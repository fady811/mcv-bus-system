# MCV Smart Employee Bus Management System — Backend

ASP.NET Core 8 Web API for tracking employee buses at MCV (bus manufacturer, Egypt).
Three actors: **Employee** (passenger), **Driver**, **Admin/SuperAdmin**.

## Tech Stack

| Layer | Technology |
|---|---|
| API | ASP.NET Core 8 Web API |
| Database | SQL Server 2019+ + EF Core 8 |
| Real-time | SignalR |
| Background jobs | Hangfire |
| Push notifications | Firebase Cloud Messaging |
| Routing / ETA | Self-hosted OSRM |
| Auth | JWT Bearer (5-min access token + refresh rotation) |

## Prerequisites

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- SQL Server 2019 or later (LocalDB works for development)
- (Optional) [OSRM](http://project-osrm.org/) running locally on port 5000 for ETA features

## Local Setup

### 1. Clone and restore

```bash
git clone <repo-url>
cd MCV
dotnet restore
```

### 2. Configure secrets

Create `McvBus.Api/appsettings.Development.json` (never commit this file):

```json
{
  "ConnectionStrings": {
    "Default": "Server=localhost;Database=McvBusDb;Trusted_Connection=True;TrustServerCertificate=True"
  },
  "Jwt": {
    "SecretKey": "your-secret-key-at-least-32-chars-long",
    "Issuer": "McvBusApi",
    "Audience": "McvBusClients",
    "AccessTokenMinutes": 5,
    "RefreshTokenDays": 30
  },
  "Firebase": {
    "ProjectId": "your-firebase-project-id",
    "ServiceAccountJson": "{ ... }"
  },
  "Osrm": {
    "BaseUrl": "http://localhost:5000"
  },
  "Cors": {
    "AllowedOrigins": ["http://localhost:3000", "http://localhost:5173"]
  }
}
```

Alternatively use [.NET user secrets](https://learn.microsoft.com/en-us/aspnet/core/security/app-secrets):

```bash
cd McvBus.Api
dotnet user-secrets set "Jwt:SecretKey" "your-secret-key-at-least-32-chars-long"
```

### 3. Apply migrations

```bash
dotnet ef database update -p McvBus.Infrastructure -s McvBus.Api
```

### 4. Seed demo data

The following script creates the SuperAdmin user and seeds lookup data (roles, permissions):

```bash
sqlcmd -S localhost -d McvBusDb -i scripts/seed-superadmin.sql
```

### 5. Run the API

```bash
dotnet run --project McvBus.Api
```

The API listens on `https://localhost:7xxx` / `http://localhost:5xxx` (ports printed at startup).

- **Swagger UI:** `https://localhost:<port>/swagger`
- **Hangfire dashboard:** `https://localhost:<port>/jobs` (SuperAdmin JWT required)

## Running Tests

```bash
# Unit tests only (no SQL Server needed)
dotnet test --filter "Category!=Integration"

# All tests including integration (requires local SQL Server)
dotnet test
```

Integration tests use database `McvBusIntegrationTests` on `localhost`. They call `MigrateAsync()` on startup and clean up after each test class.

## Adding a Migration

```bash
dotnet ef migrations add <Name> -p McvBus.Infrastructure -s McvBus.Api
dotnet ef database update  -p McvBus.Infrastructure -s McvBus.Api
```

## Project Structure

```
McvBus.Api/            Controllers, middleware, Program.cs, SignalR hubs
McvBus.Application/    Services, DTOs, validators, interfaces
McvBus.Infrastructure/ EF Core, repositories, external clients (OSRM, FCM)
McvBus.Domain/         Entities, enums, constants
McvBus.Tests/          xUnit (unit + integration)
docs/                  API design, schema, build checklist
scripts/               SQL seed scripts
```

Dependency direction: `Api → Application → Infrastructure → Domain`. Domain references nothing.

## Key Conventions

- Routes: `/api/v1/...`, kebab-case URLs, camelCase JSON
- Errors: RFC 7807 problem details with a custom `code` field
- All I/O is async; methods are suffixed `Async`
- FluentValidation — one validator class per request DTO
- Controllers stay thin — no business logic, no `DbContext` access

## API Documentation

See [`docs/API_Design.md`](docs/API_Design.md) for the full endpoint reference including request/response shapes, status codes, and auth requirements.

## Background Jobs

Managed by Hangfire. Jobs run automatically when the server starts:

| Job | Schedule | Purpose |
|---|---|---|
| `stale-trip-monitor` | Every minute | Marks trips as Stale/Abandoned and notifies admins |
| `delay-alert` | Every minute | Alerts passengers when a trip is running late |
| `location-archival` | Daily 02:00 UTC | Moves old `TripLocations` to history table |
| `data-purge` | Sunday 03:00 UTC | Purges expired notifications and tokens |

## Environment Variables (Production)

Set these in your hosting environment instead of `appsettings.json`:

```
ConnectionStrings__Default=Server=...
Jwt__SecretKey=...
Firebase__ServiceAccountJson=...
Osrm__BaseUrl=http://osrm:5000
```
