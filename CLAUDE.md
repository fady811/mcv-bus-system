# MCV Smart Employee Bus Management System

Backend for a graduation project: employee bus tracking for MCV (bus manufacturer, Egypt).
Three actors — **Employee** (passenger), **Driver**, **Admin/SuperAdmin**.

## Stack

| Layer | Technology |
|---|---|
| API | ASP.NET Core 8 Web API |
| Database | SQL Server + EF Core |
| Real-time | SignalR |
| Background jobs | Hangfire |
| Push | Firebase Cloud Messaging |
| Routing/ETA | Self-hosted OSRM + historical model (**not** Google Maps) |
| Mobile | Flutter (separate repo) |
| Dashboard | React (separate repo) |

## Reference Documents

Read these before non-trivial work. They are the source of truth — if code disagrees with them, the docs win unless the user says otherwise.

| File | Contains |
|---|---|
| `docs/API_Design.md` | Every endpoint: method, URL, body, response, status codes, auth, validation |
| `docs/schema.sql` | Complete DDL — constraints, indexes, stored procedures |
| `docs/Backend_Checklist.md` | 519 build tasks in dependency order |

## Project Structure

```
McvBus.Api/            Controllers, middleware, Program.cs, SignalR hubs
McvBus.Application/    Services, DTOs, validators, interfaces
McvBus.Infrastructure/ EF Core, repositories, external clients (OSRM, FCM)
McvBus.Domain/         Entities, enums, constants
McvBus.Tests/          xUnit
```

Dependency direction: `Api → Application → Infrastructure → Domain`. Domain references nothing.

## Conventions

- **Routes:** `/api/v1/...`, kebab-case URLs, camelCase JSON
- **Dates:** ISO 8601 with offset. Store UTC, `DATETIME2`
- **Errors:** RFC 7807 problem details + custom `code` field from `ErrorCodes`
- **Async:** all I/O is async; suffix methods `Async`
- **Validation:** FluentValidation, one validator class per request DTO
- **Controllers stay thin** — no business logic, no `DbContext` access. Inject a service.
- **DTOs in, DTOs out.** Never return an EF entity from a controller.

## Hard Rules

These are decisions already made after review. Do not silently revise them.

1. **No `ActualStart >= ScheduledStart` constraint.** Early departure is legal — all passengers boarded. Such a constraint would reject the insert and the trip could not start.

2. **Cascade on ownership, `NO ACTION` on reference.** `TripLocations`, `TripStopArrivals`, `Incidents`, request subtypes cascade from their parent. Anything referencing `Users`, `Routes`, `Stops`, `Buses` uses `NO ACTION` — deleting a driver must never erase their trip history.

3. **`AuditLogs.UserId` is `NO ACTION` and nullable.** An audit trail that vanishes with the user defeats its purpose. NULL means system-initiated.

4. **Requests use Class Table Inheritance, not JSON.** Base `Requests` table + `RouteChangeRequests` / `AbsenceRequests` / `LateArrivalRequests` / `StopChangeRequests`. A JSON column cannot carry a foreign key.

5. **Ownership ≠ permission.** A driver holds no permissions but may start *their own* trip. Check `trip.DriverId == currentUserId` in the handler. Never model row-level ownership as a permission.

6. **Location ingestion is always a batch**, even for one point — online and offline replay must run identical code. Deduplication via `UNIQUE (TripId, ClientPointId)`.

7. **Access token = 5 minutes.** Permissions live in JWT claims, so revocation lags by the token lifetime. This is a documented trade-off; do not add a revocation-table lookup on every request.

8. **Geofence hysteresis:** enter at `radius`, leave at `radius × 1.2`. Without it a bus idling on the boundary fires repeated events.

9. **Never cache** live positions, ETA, or trip state. Cache routes, stops, and permission definitions only (1 hour, invalidate on write).

10. **Employee devices never transmit location.** Only the driver's device produces a stream; employees consume it. This is a privacy commitment.

11. **Points with `AccuracyMeters > 100` are stored but excluded** from geofence and ETA evaluation.

12. **Filtered indexes** on active trips, pending requests, unread notifications, open incidents. The tables grow without bound; the working sets do not.

## Soft Delete

`IsActive` and `DeletedAt` mean **different things** and both are kept.
- `IsActive = 0` → suspended / on leave, still an employee
- `DeletedAt` set → removed from the organisation (always paired with `DeletedBy`)
- For buses: `Status = UnderMaintenance` is not `DeletedAt` (retired from fleet)

Global query filters exclude soft-deleted rows. Use `IgnoreQueryFilters()` for admin/audit views.

## Testing

- Unit tests for: geofence transitions, ETA fallback, scheduling conflicts, token generation
- Integration tests for: every controller happy path + every documented 409
- Use `WebApplicationFactory` with a test database, not mocks, for integration tests

## Commands

```bash
dotnet build
dotnet test
dotnet ef migrations add <Name> -p McvBus.Infrastructure -s McvBus.Api
dotnet ef database update -p McvBus.Infrastructure -s McvBus.Api
dotnet run --project McvBus.Api
```

## When Stuck

If the API spec is ambiguous or a requirement seems to contradict a hard rule above, **stop and ask** rather than guessing. Several of these rules exist because an earlier design was reviewed and corrected.
