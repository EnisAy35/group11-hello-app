const express = require("express");
const { DefaultAzureCredential } = require("@azure/identity");
const { SecretClient } = require("@azure/keyvault-secrets");
const { Client } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;

// --- Key Vault -------------------------------------------------------------

const SECRET_NAMES = {
  host: "db-host",
  user: "db-user",
  password: "db-password",
  database: "db-name",
};

// Cache the in-flight/resolved promise so concurrent requests share one fetch.
let dbConfigPromise = null;

async function fetchDbConfig() {
  const vaultUrl = process.env.KEYVAULT_URL;
  if (!vaultUrl) {
    throw new Error("KEYVAULT_URL environment variable is not set");
  }

  // Uses managed identity on Azure, `az login` locally.
  const client = new SecretClient(vaultUrl, new DefaultAzureCredential());

  const entries = await Promise.all(
    Object.entries(SECRET_NAMES).map(async ([key, name]) => {
      const secret = await client.getSecret(name);
      return [key, secret.value];
    })
  );

  return Object.fromEntries(entries);
}

function getDbConfig() {
  if (!dbConfigPromise) {
    dbConfigPromise = fetchDbConfig().catch((err) => {
      dbConfigPromise = null; // don't cache failures; retry on next request
      throw err;
    });
  }
  return dbConfigPromise;
}

// --- Routes ----------------------------------------------------------------

app.get("/", (req, res) => {
  res.type("text/plain").send("OK");
});

app.get("/hello", async (req, res) => {
  let stage = "keyvault";
  let client;
  try {
    const cfg = await getDbConfig();

    stage = "database";
    client = new Client({
      host: cfg.host,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      port: 5432,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 10000,
    });
    await client.connect();

    const { rows } = await client.query("SELECT version(), now()");
    res.json({
      message: "Hello from Group 11",
      db_version: rows[0].version,
      db_time: rows[0].now,
    });
  } catch (err) {
    // Full details go to the App Service log stream only; the response
    // never contains secret values or connection details.
    console.error(`/hello failed during ${stage}:`, err);
    res.status(500).json({
      error:
        stage === "keyvault"
          ? "Failed to read database credentials from Key Vault"
          : "Failed to query the PostgreSQL database",
      stage,
    });
  } finally {
    if (client) await client.end().catch(() => {});
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
