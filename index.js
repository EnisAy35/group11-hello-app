const express = require("express");
const { DefaultAzureCredential } = require("@azure/identity");
const { SecretClient } = require("@azure/keyvault-secrets");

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

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
