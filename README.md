# Group 11 Hello App

A minimal Express app for **Azure App Service (Linux, Node 20)**.

- `GET /` – returns `OK` (health check).
- `GET /hello` – reads PostgreSQL credentials from **Azure Key Vault**, connects to
  **Azure Database for PostgreSQL Flexible Server**, runs `SELECT version(), now()` and returns:

  ```json
  { "message": "Hello from Group 11", "db_version": "...", "db_time": "..." }
  ```

  On failure it returns HTTP 500 with a generic error (no secrets). Details are in the log stream.

Secrets are fetched with `DefaultAzureCredential` (the app's managed identity on Azure)
and cached in memory after the first successful fetch.

## Environment variables

| Name           | Required | Description                                               |
| -------------- | -------- | --------------------------------------------------------- |
| `KEYVAULT_URL` | yes      | Vault URL, e.g. `https://<vault-name>.vault.azure.net/`   |
| `PORT`         | no       | Port to listen on (set by App Service; defaults to 3000)  |

Required Key Vault secrets: `db-host`, `db-user`, `db-password`, `db-name`.

On Azure, enable the Web App's system-assigned managed identity and give it read access to
secrets (e.g. the **Key Vault Secrets User** role).

## Run locally

```bash
az login
npm install
KEYVAULT_URL=https://<vault-name>.vault.azure.net/ npm start
```

PowerShell: `$env:KEYVAULT_URL="https://<vault-name>.vault.azure.net/"; npm start`

`DefaultAzureCredential` picks up your `az login` session, so your user needs secret read
access on the vault, and your IP must be allowed by the PostgreSQL server firewall.

Then open http://localhost:3000/hello.

## Deploy (local git)

```bash
git remote add azure <deployment-git-url-from-portal>
git push azure main:master
```

Set `KEYVAULT_URL` under the Web App's *Configuration → Application settings*.
