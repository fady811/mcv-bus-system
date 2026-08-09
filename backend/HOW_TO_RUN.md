# HOW TO RUN — MCV Bus Backend

## Prerequisites

| Tool | Minimum version | Notes |
|---|---|---|
| .NET SDK | 8.0 | `dotnet --version` to check |
| SQL Server | 2019 or later | LocalDB, Express, or Developer edition all work |
| (Optional) OSRM | any | ETA endpoints fall back gracefully if unavailable |
| (Optional) Firebase service account | — | Push notifications; skipped if file is absent |

---

## 1 — Connection string setup

The default connection string in [`McvBus.Api/appsettings.json`](McvBus.Api/appsettings.json) uses Windows Authentication:

```
Server=localhost;Database=McvBus;Trusted_Connection=True;TrustServerCertificate=True
```

**To override without editing the committed file**, use .NET User Secrets:

```bash
dotnet user-secrets set "ConnectionStrings:Default" "Server=.;Database=McvBus;Trusted_Connection=True;TrustServerCertificate=True" --project McvBus.Api
```

Or set an environment variable before running:

```bash
# PowerShell
$env:ConnectionStrings__Default = "Server=.;Database=McvBus;User Id=sa;Password=YourPass;TrustServerCertificate=True"
```

---

## 2 — JWT secret

The secret key **must** be set via user secrets (never committed):

```bash
dotnet user-secrets set "Jwt:SecretKey" "replace-with-a-long-random-string-at-least-32-chars" --project McvBus.Api
```

---

## 3 — Apply migrations

Run once after cloning, and again after pulling new migration files:

```bash
dotnet ef database update -p McvBus.Infrastructure -s McvBus.Api
```

To add a new migration during development:

```bash
dotnet ef migrations add <MigrationName> -p McvBus.Infrastructure -s McvBus.Api
```

---

## 4 — Seed the first SuperAdmin

After migrations, run [`../scripts/seed-superadmin.sql`](../scripts/seed-superadmin.sql) against the `McvBus` database.  
The script inserts employee number `SYS-00001` / full name `System Administrator`.  

> **Password:** replace `REPLACE_WITH_GENERATED_HASH` in the script with a hash produced by  
> `IPasswordHasher<User>.HashPassword()`, or use the `/api/v1/auth/change-password` endpoint  
> immediately after first login with a temporary value.

Demo data (two routes, stops, one driver, two employees) is in [`../scripts/seed-demo.sql`](../scripts/seed-demo.sql).  
Demo password placeholder: `DemoPass@2024` (replace hash the same way).

---

## 5 — Run the API

```bash
dotnet run --project McvBus.Api
```

The server starts on **`http://localhost:5297`** (HTTP) and `https://localhost:7143` (HTTPS).

---

## 6 — Swagger UI

Open in a browser:

```
http://localhost:5297/swagger
```

Available only when `ASPNETCORE_ENVIRONMENT=Development` (the default for `dotnet run`).

---

## 7 — Run tests

```bash
dotnet test
```

Integration tests use `WebApplicationFactory` against a real test database. Ensure SQL Server is running and the connection string resolves before running them.

---

## Common issues

| Symptom | Fix |
|---|---|
| `A network-related or instance-specific error` | SQL Server not running, or wrong server name in connection string |
| `Login failed for user` | Switch to SQL auth, or check Windows auth is enabled |
| `Jwt:SecretKey is missing` | Run the `dotnet user-secrets set` command in step 2 |
| Hangfire dashboard missing | Only registered in Development; check `ASPNETCORE_ENVIRONMENT` |
| OSRM timeouts | Expected if OSRM is not running; ETA endpoints return a fallback estimate |
