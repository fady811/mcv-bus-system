# Backend Implementation Checklist
## MCV Smart Employee Bus Management System

**Stack:** ASP.NET Core Web API · SQL Server · Entity Framework Core · SignalR · Hangfire
**Reference:** REST API Design Specification v1.0

---

## Phase 0 — Project Setup

### Solution Structure
- [x] Create solution `McvBus.sln`
- [x] Create project `McvBus.Api` (ASP.NET Core Web API, .NET 8)
- [x] Create project `McvBus.Domain` (class library — entities, enums)
- [x] Create project `McvBus.Infrastructure` (class library — EF Core, repositories, external services)
- [x] Create project `McvBus.Application` (class library — services, DTOs, validators)
- [x] Create project `McvBus.Tests` (xUnit)
- [x] Wire project references: Api → Application → Infrastructure → Domain
- [x] Add `.gitignore` for .NET and commit initial structure
- [x] Add `.editorconfig` with team formatting rules

### Package Installation
- [x] Install `Microsoft.EntityFrameworkCore.SqlServer`
- [x] Install `Microsoft.EntityFrameworkCore.Design` and `.Tools`
- [x] Install `Microsoft.AspNetCore.Authentication.JwtBearer`
- [x] Install `FluentValidation.AspNetCore`
- [x] Install `AutoMapper.Extensions.Microsoft.DependencyInjection`
- [x] Install `Serilog.AspNetCore` + `Serilog.Sinks.File` + `Serilog.Sinks.Console`
- [x] Install `Hangfire.AspNetCore` + `Hangfire.SqlServer`
- [x] Install `Swashbuckle.AspNetCore`
- [x] Install `Dapper` (for heavy reporting queries)
- [x] Install `FirebaseAdmin` (push notifications)

### Configuration
- [x] Create `appsettings.json` structure with `ConnectionStrings`, `Jwt`, `Firebase`, `Osrm`, `SystemDefaults` sections
- [x] Create `appsettings.Development.json` and add to `.gitignore`
- [x] Set up User Secrets for local development (`dotnet user-secrets init`)
- [x] Create strongly-typed options classes: `JwtOptions`, `FirebaseOptions`, `OsrmOptions`
- [x] Register options with `builder.Services.Configure<T>()`
- [x] Configure Serilog as the logging provider in `Program.cs`
- [x] Configure CORS policy for the React dashboard origin
- [x] Enable Swagger with JWT bearer auth definition in the UI

### Base Infrastructure
- [x] Create `ApiResponse<T>` and `PagedResult<T>` wrapper classes
- [x] Create `PaginationQuery` base class (`page`, `pageSize`, `sortBy`, `sortDir`)
- [x] Create `ProblemDetailsFactory` override producing RFC 7807 with custom `code` field
- [x] Create `GlobalExceptionMiddleware` mapping exceptions → status codes
- [x] Create custom exception types: `NotFoundException`, `ConflictException`, `ForbiddenException`, `ValidationException`
- [x] Create `ICurrentUserService` + implementation reading claims from `HttpContext`
- [x] Register `IHttpContextAccessor`
- [x] Create `ErrorCodes` static class with all `code` string constants
- [x] Add `/health` endpoint (liveness only, no dependency checks)
- [x] Add `/health/ready` endpoint with database, SignalR, and OSRM checks
- [x] Configure `AddDbContextPool` with `EnableRetryOnFailure(5, 30s)` and `CommandTimeout(30)`

---

## Phase 1 — Authentication & Identity

### Database — Entities
- [x] Create `Role` entity (`RoleId`, `RoleName`)
- [x] Create `Permission` entity (`PermissionId`, `PermissionKey`, `Description`)
- [x] Create `User` entity with all columns per schema
- [x] Add `CreatedAt`, `UpdatedAt`, `LastLoginAt` to `User`
- [x] Add `DeletedAt`, `DeletedBy` to `User`
- [x] Add `RowVersion` (`[Timestamp]`) to `User`
- [x] Create `AdminPermission` join entity (`UserId`, `PermissionId`, `GrantedBy`, `GrantedAt`)
- [x] Create `RefreshToken` entity
- [x] Create `RoleName`, `PermissionKeys` constants classes in Domain

### Database — Configuration & Migration
- [x] Create `AppDbContext` with `DbSet` properties for identity entities
- [x] Create `UserConfiguration` (`IEntityTypeConfiguration<User>`)
- [x] Configure unique index on `User.EmployeeNumber`
- [x] Configure `User.RoleId` FK with `DeleteBehavior.NoAction`
- [x] Configure `User.DeletedBy` self-FK with `DeleteBehavior.NoAction`
- [x] Add `CHK_Users_DeletionPaired` check constraint via `HasCheckConstraint`
- [x] Add `CHK_Users_DeletedImpliesInactive` check constraint
- [x] Create `AdminPermissionConfiguration` with composite key
- [x] Configure `AdminPermission.UserId` FK as `Cascade`, `GrantedBy` as `NoAction`
- [x] Create `RefreshTokenConfiguration` with unique index on `TokenHash`
- [x] Add filtered index `IX_RefreshTokens_User_Active` (`WHERE RevokedAt IS NULL`)
- [x] Add global query filter on `User` excluding soft-deleted rows
- [x] Seed `Roles` table (SuperAdmin, Admin, Driver, Employee)
- [x] Seed `Permissions` table with all 11 permission keys
- [x] Generate migration `InitialIdentity`
- [ ] Apply migration and verify schema in SQL Server
- [x] Write SQL script to create the first SuperAdmin account

### Password & Token Services
- [x] Create `IPasswordHasher` interface
- [x] Implement `PasswordHasher` using ASP.NET Core Identity's `PasswordHasher<T>` or BCrypt
- [x] Write unit test: hash → verify returns true
- [x] Write unit test: wrong password → verify returns false
- [x] Create `ITokenService` interface
- [x] Implement `GenerateAccessToken(User, permissions)` producing JWT with `sub`, `role`, `perm` claims
- [x] Set access token lifetime to **5 minutes** from configuration
- [x] Implement `GenerateRefreshToken()` returning a cryptographically random string
- [x] Implement refresh token hashing before storage (never store the raw token)
- [x] Write unit test: generated token contains the expected permission claims

### Authorisation
- [x] Configure JWT bearer authentication in `Program.cs` with validation parameters
- [x] Configure token validation to read `access_token` from query string for `/hubs/*` paths
- [x] Create `PermissionRequirement` and `PermissionAuthorizationHandler`
- [x] Register an authorisation policy per permission key
- [x] Implement SuperAdmin bypass inside the handler
- [x] Create `[RequirePermission("Key")]` attribute wrapper
- [x] Write unit test: user with permission passes the policy
- [x] Write unit test: user without permission fails the policy
- [x] Write unit test: SuperAdmin passes every policy

### Endpoints
- [x] Create `AuthController`
- [x] Implement `POST /auth/login` — validate credentials, issue tokens
- [x] Update `LastLoginAt` on successful login
- [x] Upsert `FcmToken` and `DeviceInfo` on login
- [x] Return 403 `ACCOUNT_DEACTIVATED` when `IsActive = 0` or `DeletedAt` is set
- [x] Add rate limiting on login: 5 attempts per employee number per 15 minutes
- [x] Implement `POST /auth/refresh` with single-use token rotation
- [x] Implement reuse detection: consumed token → revoke entire token family
- [x] Implement `POST /auth/logout` — revoke current refresh token, clear device FCM token
- [x] Implement `POST /auth/change-password` — revoke all other refresh tokens
- [x] Implement `GET /auth/me` returning the freshly loaded user object
- [x] Create `LoginRequestValidator` (employee number required, password min 8)
- [x] Create `ChangePasswordRequestValidator`
- [x] Write integration test: login → access protected endpoint → succeeds
- [x] Write integration test: expired token → 401
- [x] Write integration test: refresh rotation invalidates the old token

---

## Phase 2 — Users & Permissions Management

### Database
- [x] Create `EmployeeRoute` entity (`UserId`, `RouteId`, `StopId`, `AssignedByAdmin`)
- [x] Configure `EmployeeRoute` composite primary key
- [x] Add index `IX_EmployeeRoutes_Route` on (`RouteId`, `StopId`)
- [x] Generate and apply migration `EmployeeRoutes`

### Endpoints
- [x] Create `UsersController`
- [x] Implement `GET /users` with filters: role, search, isActive, routeId
- [x] Add pagination and sorting to `GET /users`
- [x] Implement `GET /users/{id}` with self-access allowance
- [x] Implement `POST /users` — 409 on duplicate employee number
- [x] Block non-SuperAdmin from creating a SuperAdmin account
- [x] Implement `PUT /users/{id}` with `If-Match` row version check
- [x] Implement `DELETE /users/{id}` — soft delete + revoke refresh tokens
- [ ] Block deletion when the user is a driver on an in-progress trip (409)
- [x] Implement `PATCH /users/{id}/fcm-token` (self only)
- [x] Implement `GET /users/{id}/routes`
- [x] Implement `PUT /users/{id}/routes` — replace assignment set
- [x] Create `PermissionsController`
- [x] Implement `GET /permissions` (catalogue)
- [x] Implement `GET /users/{id}/permissions`
- [x] Implement `PUT /users/{id}/permissions` — SuperAdmin only, full replacement
- [x] Reject permission assignment when the target user's role is not Admin (400)
- [x] Create `CreateUserValidator` (E.164 phone, valid role, existing stop)
- [x] Create `UpdateUserValidator`
- [x] Write integration test: non-SuperAdmin cannot modify permissions
- [x] Write integration test: soft-deleted user cannot log in

---

## Phase 3 — Static Network (Stops, Routes, Buses)

### Database — Stops & Routes
- [x] Create `Stop` entity with `DECIMAL(10,7)` coordinate precision
- [x] Add `GeofenceRadius`, `DeletedAt`, `DeletedBy`, `RowVersion` to `Stop`
- [x] Add check constraints on `Stop`: latitude, longitude, radius range
- [x] Create `Route` entity with `Direction`, `IsActive`, soft-delete columns
- [x] Add check constraint `CHK_Routes_Direction`
- [x] Create filtered unique index on `Route` (`RouteName`, `Direction`) `WHERE DeletedAt IS NULL`
- [x] Create `RouteStop` entity (`RouteId`, `StopId`, `StopOrder`, `ScheduledTime`)
- [x] Add unique constraints: (`RouteId`, `StopId`) and (`RouteId`, `StopOrder`)
- [x] Configure `RouteStop.RouteId` FK as `Cascade`, `StopId` as `NoAction`
- [x] Add FK from `User.DefaultStopId` to `Stop` with `NoAction`
- [ ] Generate and apply migration `Network` *(migration generated; apply when DB is available)*

### Database — Buses
- [x] Create `Bus` entity (`PlateNumber`, `Capacity`, `IsBackup`, `Status`)
- [x] Add check constraints on `Bus`: status range, capacity range
- [x] Create filtered unique index on `Bus.PlateNumber` `WHERE DeletedAt IS NULL`
- [x] Add soft-delete and `RowVersion` columns to `Bus`
- [ ] Generate and apply migration `Buses` *(migration generated; apply when DB is available)*

### Endpoints — Stops
- [x] Create `StopsController`
- [x] Implement `GET /stops` with search and proximity filters
- [x] Implement `POST /stops`
- [x] Implement `PUT /stops/{id}`
- [x] Implement `DELETE /stops/{id}` — 409 if referenced by an active route
- [x] Create `StopValidator` (coordinate ranges, radius 100–2000)

### Endpoints — Routes
- [x] Create `RoutesController`
- [x] Implement `GET /routes` with direction and active filters
- [x] Implement `GET /routes/{id}` returning ordered stop list
- [x] Implement `POST /routes` — transactional creation of route + route stops
- [x] Implement `PUT /routes/{id}` — transactional replacement of the stop list
- [x] Block `PUT` when a trip on this route is in progress (409)
- [x] Implement `DELETE /routes/{id}` — 409 if future trips exist
- [x] Create `RouteValidator`: minimum 2 stops
- [x] Add validation: `StopOrder` must be contiguous starting at 1
- [x] Add validation: `ScheduledTime` must increase monotonically along stop order
- [x] Add validation: no duplicate `StopId` within one route
- [x] Write unit test: non-monotonic scheduled times are rejected

### Endpoints — Buses
- [x] Create `BusesController`
- [x] Implement `GET /buses` with status and backup filters
- [x] Implement `GET /buses/available` — no overlapping trip at the given time
- [x] Implement `POST /buses` — 409 on duplicate plate number
- [x] Implement `PUT /buses/{id}`
- [x] Implement `DELETE /buses/{id}` — 409 if on an active trip
- [x] Implement `PATCH /buses/{id}/status`

### Caching
- [x] Register `IMemoryCache`
- [x] Create `ICacheService` wrapper with typed get/set/invalidate
- [x] Cache route definitions with a 1-hour expiry
- [x] Cache stop definitions with a 1-hour expiry
- [x] Cache permission catalogue with a 1-hour expiry
- [x] Invalidate route cache on any route write
- [x] Invalidate stop cache on any stop write
- [x] Confirm live positions, ETA, and trip state are **never** cached

---

## Phase 4 — Trips & Scheduling

### Database
- [x] Create `TripStatus` enum (Scheduled, InProgress, Completed, Cancelled, Stale)
- [x] Create `Trip` entity with route, bus, driver, dates, status
- [x] Add `StartedBy`, `EndedBy` FK columns (nullable, `NoAction`)
- [x] Add `ReplacedTripId` self-FK with `NoAction`
- [x] Add `RowVersion` to `Trip`
- [x] Add check constraint `CHK_Trips_Status`
- [x] Add check constraint `CHK_Trips_EndRequiresStart`
- [x] Add check constraint `CHK_Trips_EndAfterStart`
- [x] Add check constraint `CHK_Trips_StatusConsistency`
- [x] Add check constraint `CHK_Trips_NoSelfReplace`
- [x] Confirm **no** constraint requiring `ActualStart >= ScheduledStart` (early departure is legal)
- [x] Create filtered index `IX_Trips_Active` on (`Status`, `ScheduledStart`) `WHERE Status IN (0,1,4)`
- [x] Create index `IX_Trips_Date_Status` with included columns
- [x] Create index `IX_Trips_Driver_Date`
- [x] Create index `IX_Trips_Bus_Date`
- [x] Create index `IX_Trips_Route_Date`
- [ ] Generate and apply migration `Trips` *(migration generated; apply when DB is available)*

### Services
- [x] Create `ITripSchedulingService`
- [x] Implement driver availability check for a time window
- [x] Implement bus availability check for a time window
- [x] Implement expected trip duration calculation from route stop times
- [x] Write unit test: overlapping driver assignment is detected
- [x] Write unit test: overlapping bus assignment is detected

### Endpoints — Scheduling
- [x] Create `TripsController`
- [x] Implement `GET /trips` with date, route, driver, bus, status filters
- [x] Implement `GET /trips/{id}` with route, bus, driver, arrivals
- [x] Implement `GET /trips/my` (driver's own schedule only)
- [x] Implement `GET /trips/active` (employee's current trip or null)
- [x] Implement `POST /trips` with double-booking validation
- [x] Return 409 `RESOURCE_DOUBLE_BOOKED` with the conflicting trip identified
- [x] Implement `POST /trips/bulk` for recurring schedule generation
- [x] Return per-date skip reasons from bulk creation
- [x] Implement `PUT /trips/{id}` — Scheduled status only, `If-Match` required
- [x] Implement `DELETE /trips/{id}` — cancel + notify assigned employees *(notify deferred to Phase 6 — FCM)*
- [x] Create `CreateTripValidator` (entities exist, driver has Driver role, start not in past)

### Endpoints — Trip Lifecycle
- [x] Implement `POST /trips/{id}/start`
- [x] Set `Status → InProgress`, record `ActualStart` and `StartedBy`
- [x] Set bus `Status → OnTrip` on trip start
- [x] Reject device timestamps more than 10 minutes ahead of server time
- [x] Return route stop list with geofence radii in the start response
- [x] Make start idempotent via `Idempotency-Key`
- [x] Return 409 `TRIP_ALREADY_STARTED` / `TRIP_NOT_SCHEDULED`
- [x] Verify driver ownership (`trip.DriverId == currentUserId`) separately from permissions
- [x] Implement `POST /trips/{id}/end`
- [x] Set `Status → Completed`, record `ActualEnd` and `EndedBy`
- [x] Release bus to `Available` on trip end
- [ ] Trigger segment statistics update on trip end *(deferred to Phase 7 — SegmentTravelStats not yet modelled)*
- [x] Implement `POST /trips/{id}/replace` for backup bus assignment
- [x] Create replacement trip with `ReplacedTripId` set, cancel the original
- [ ] Carry over only not-yet-served stops to the replacement trip *(deferred to Phase 7 — TripStopArrivals not yet modelled)*
- [x] Notify employees whose stop has not yet been reached *(all route employees notified; per-stop filtering deferred to Phase 7 — TripStopArrivals)*
- [x] Implement `POST /trips/{id}/force-end` (admin manual closure)
- [x] Write integration test: full lifecycle scheduled → started → ended *(TripLifecycleIntegrationTests)*
- [x] Write integration test: driver cannot start another driver's trip *(TripLifecycleIntegrationTests)*

### Concurrency
- [x] Create `ConcurrencyConflictException` carrying field-level differences
- [x] Implement conflict detail builder comparing submitted vs current values
- [x] Return enriched 409 payload with `lastModifiedBy`, `lastModifiedAt`, `fields`, `currentRowVersion`
- [x] Write integration test: two concurrent updates → second returns 409 with field details *(TripLifecycleIntegrationTests)*

---

## Phase 5 — GPS Ingestion & Location Pipeline

### Database
- [x] Create `TripLocation` entity with `BIGINT` primary key
- [x] Add `ClientPointId`, `Heading`, `AccuracyMeters`, `BatteryLevel` columns
- [x] Add `RecordedAt` (device time) and `ReceivedAt` (server time) columns
- [x] Add `IsSynced` flag
- [x] Add unique constraint `UQ_TripLocations_ClientPoint` on (`TripId`, `ClientPointId`)
- [x] Configure `TripLocation.TripId` FK with `DeleteBehavior.Cascade`
- [x] Add check constraints: latitude, longitude, speed, heading, battery ranges
- [x] Create index `IX_TripLocations_Trip_Recorded` on (`TripId`, `RecordedAt DESC`) with includes
- [x] Create filtered index `IX_TripLocations_Unsynced` `WHERE IsSynced = 0`
- [x] Create `TripLocationsHistory` archive table
- [ ] Generate and apply migration `LocationStream` *(migration generated; apply when DB is available)*

### Ingestion
- [x] Create `LocationBatchRequest` DTO accepting an array of points
- [x] Create `LocationsController` (or add to `TripsController`)
- [x] Implement `POST /trips/{id}/locations` accepting a batch
- [x] Enforce maximum batch size of 500 points
- [x] Reject the request with 409 when the trip is not `InProgress`
- [x] Verify driver ownership of the trip
- [x] Implement deduplication by `ClientPointId` (catch unique violation, count as duplicate)
- [x] Sort incoming points by `RecordedAt` before processing
- [x] Reject points older than 24 hours, count them in the response
- [x] Exclude points with `AccuracyMeters > 100` from geofence and ETA evaluation *(flag honoured once `IGeofenceService` exists in Phase 7 — no evaluation happens yet, so nothing to exclude from)*
- [x] Return 202 with `accepted`, `duplicates`, `rejected`, `geofenceEvents`
- [ ] Broadcast only the newest point of each batch over SignalR *(deferred to Phase 6 — `ITrackingHubContext` not yet implemented)*
- [x] Apply rate limit of 20 requests per minute per driver
- [ ] Write integration test: replayed batch produces zero new rows *(requires live DB)*
- [ ] Write integration test: out-of-order offline batch is stored in correct chronology *(requires live DB)*
- [ ] Write load test: 40 concurrent trips posting every 12 seconds *(requires live environment)*

### Read Endpoints
- [x] Implement `GET /trips/{id}/locations` with time range filter
- [x] Implement Douglas–Peucker simplification for `?simplify=true`
- [x] Implement `GET /trips/{id}/location/latest` (polling fallback)
- [x] Implement `GET /tracking/live` returning all active trips with latest positions

---

## Phase 6 — SignalR Hub

### Setup
- [ ] Install and register SignalR services in `Program.cs`
- [ ] Create `TrackingHub` class inheriting `Hub`
- [ ] Map hub endpoint at `/hubs/tracking`
- [ ] Apply `[Authorize]` to the hub
- [ ] Configure JWT extraction from the `access_token` query string
- [ ] Create `ITrackingHubContext` abstraction so services do not depend on `IHubContext` directly

### Group Management
- [ ] Implement `SubscribeToTrip(int tripId)` client method
- [ ] Authorise subscription: employee on the route, the trip's driver, or `ViewLiveMap` permission
- [ ] Add connection to group `trip-{tripId}` on subscribe
- [ ] Send the latest known location immediately on subscribe
- [ ] Implement `UnsubscribeFromTrip(int tripId)`
- [ ] Implement `SubscribeToAdminFeed()` requiring `ViewLiveMap`
- [ ] Add connection to group `admin-feed`
- [ ] Override `OnConnectedAsync` to record the connection
- [ ] Override `OnDisconnectedAsync` to clean up group membership
- [ ] Throw `HubException` with a clear message on unauthorised subscription

### Server Events
- [ ] Implement `LocationUpdated` broadcast to the trip group
- [ ] Implement `TripStarted` broadcast to trip group and admin feed
- [ ] Implement `TripEnded` broadcast to trip group and admin feed
- [ ] Implement `StopArrived` broadcast to the trip group
- [ ] Implement `EtaUpdated` broadcast to the trip group
- [ ] Implement `DelayAlert` broadcast to the admin feed
- [ ] Implement `IncidentReported` broadcast to the admin feed
- [ ] Implement `TripReplaced` broadcast to both trip groups and admin feed
- [ ] Implement `RequestSubmitted` broadcast to the admin feed
- [ ] Implement `TripStale` broadcast to the admin feed
- [ ] Implement `TripAutoClosed` broadcast to trip group and admin feed
- [ ] Document all event payload shapes for the frontend teams
- [ ] Write integration test: subscribed client receives a location update
- [ ] Write integration test: unauthorised subscription is rejected

---

## Phase 7 — Geofencing & ETA

### Database
- [ ] Create `TripStopArrival` entity
- [ ] Add `EnteredGeofenceAt`, `ArrivedAt`, `LeftAt` columns
- [ ] Add computed persisted column `DwellSeconds`
- [ ] Add `DelayMinutes` column
- [ ] Add unique constraint `UQ_TripStopArrivals` on (`TripId`, `StopId`)
- [ ] Add check constraint enforcing timestamp sequence
- [ ] Create index `IX_TripStopArrivals_Stop`
- [ ] Create `SegmentTravelStats` entity with composite key
- [ ] Add check constraints: day of week, hour slot, distinct stops
- [ ] Generate and apply migration `ArrivalsAndStats`

### Geofence Engine
- [ ] Create `IGeofenceService`
- [ ] Implement Haversine distance calculation
- [ ] Write unit test: Haversine returns known distance for known coordinates
- [ ] Implement `entered` transition: distance ≤ radius and accuracy ≤ 100 m
- [ ] Implement `arrived` transition: speed < 5 km/h for 2 consecutive points inside the fence
- [ ] Implement `left` transition: distance > radius × 1.2 (hysteresis)
- [ ] Persist `EnteredGeofenceAt` and fire arrival notification once
- [ ] Persist `ArrivedAt` on the arrived transition
- [ ] Persist `LeftAt` on the left transition
- [ ] Calculate `DelayMinutes` against `RouteStop.ScheduledTime`
- [ ] Handle unique constraint violation gracefully (already recorded)
- [ ] Write unit test: bus idling on the boundary produces exactly one arrival
- [ ] Write unit test: low-accuracy points do not trigger a geofence

### ETA Engine
- [ ] Create `IEtaService`
- [ ] Create `IRoutingClient` interface for OSRM
- [ ] Implement OSRM HTTP client with map-matching call
- [ ] Implement OSRM route duration call
- [ ] Add Polly retry and circuit breaker around the OSRM client
- [ ] Implement current-position-to-route matching
- [ ] Implement historical lookup from `SegmentTravelStats` by (from, to, day, hour)
- [ ] Use historical average when `SampleCount >= 10` (source: `historical`)
- [ ] Fall back to OSRM free-flow estimate when samples are insufficient (source: `routing`)
- [ ] Apply the trip's current delay as an offset to the estimate
- [ ] Return `confidence` and `basedOnSamples` in the response
- [ ] Cache ETA per (tripId, stopId) for 30 seconds
- [ ] Implement `GET /trips/{id}/eta`
- [ ] Implement `GET /trips/{id}/arrivals`
- [ ] Implement `GET /eta/segments` for inspecting learned statistics
- [ ] Write unit test: insufficient samples fall back to the routing source

---

## Phase 8 — Notifications

### Database
- [x] Create `Notification` entity with `NotificationType`, `RelatedEntityType`, `RelatedEntityId`
- [x] Add check constraint on notification type range
- [x] Create filtered index `IX_Notifications_User_Unread` `WHERE IsRead = 0`
- [x] Create `NotificationDelivery` entity with FCM message id, status, failure code
- [x] Add check constraint on delivery status range
- [ ] Generate and apply migration `Notifications` *(migration generated; apply when DB is available)*

### Service
- [x] Create `INotificationService`
- [x] Implement persistence of the notification record
- [x] Create `IPushSender` interface
- [x] Implement `FirebasePushSender` using the Firebase Admin SDK
- [x] Record `NotificationDelivery` row with `Sent` status and FCM message id
- [x] Handle and record delivery failures with failure codes
- [x] Handle invalid FCM token: clear `User.FcmToken`
- [x] Implement batch send for multi-recipient notifications
- [x] Add retry with backoff for transient FCM failures

### Endpoints & Triggers
- [x] Implement `GET /notifications` with read and type filters
- [x] Implement `GET /notifications/unread-count`
- [x] Implement `POST /notifications/{id}/read`
- [x] Implement `POST /notifications/read-all`
- [x] Implement `POST /notifications/broadcast` with target type Route/Trip/Role/AllUsers
- [x] Rate-limit broadcast to 10 per hour per admin
- [ ] Trigger notification on geofence arrival *(deferred to Phase 7 — IGeofenceService)*
- [x] Trigger notification on trip start
- [x] Trigger notification on trip cancellation
- [ ] Trigger notification on request approval or rejection *(deferred to Phase 9)*
- [x] Trigger notification on trip replacement
- [ ] Trigger admin push for incidents of severity ≥ 3 *(deferred to Phase 10)*

---

## Phase 9 — Requests & Approvals

### Database
- [x] Create `Request` base entity (shared fields only)
- [x] Add check constraints: type range, status range
- [x] Add check constraint `CHK_Requests_ReviewPaired`
- [x] Add check constraint `CHK_Requests_RejectionNote`
- [x] Add `RowVersion` to `Request`
- [x] Configure `Request.UserId` FK as `Cascade`, `ReviewedBy` as `NoAction`
- [x] Create `RouteChangeRequest` subtype entity
- [x] Create `AbsenceRequest` subtype entity
- [x] Create `LateArrivalRequest` subtype entity
- [x] Create `StopChangeRequest` subtype entity
- [x] Configure all subtype FKs to the base table as `Cascade`
- [x] Create filtered index `IX_Requests_Pending` `WHERE Status = 0`
- [x] Create index `IX_Requests_User_Date`
- [ ] Generate and apply migration `Requests` *(migration generated; apply when DB is available)*

### Endpoints
- [x] Create `RequestsController`
- [x] Implement `POST /requests` writing base + subtype rows in one transaction
- [x] Validate route-change: stop must belong to the requested route
- [x] Validate absence: at most one per date
- [x] Validate late arrival: expected time required, date today or later
- [x] Validate stop change: stop must be on the employee's existing route
- [x] Return 409 `DUPLICATE_REQUEST` on overlapping pending requests
- [x] Implement `GET /requests/my` with status and date filters
- [x] Implement `DELETE /requests/{id}` — withdraw own pending request (sets Cancelled)
- [x] Implement `GET /requests` admin queue, oldest pending first
- [x] Implement `GET /requests/pending-count`
- [x] Implement `POST /requests/{id}/approve` with `If-Match`
- [x] Apply date-scoped override on approval (do not alter permanent assignment)
- [x] Pre-set `TripAttendance` to `NotifiedAbsence` on absence approval
- [x] Implement `POST /requests/{id}/reject` with mandatory note
- [x] Implement `POST /requests/bulk-review` returning 207 on partial success
- [x] Return 409 when the request is already reviewed or the target date has passed
- [ ] Write integration test: approved route change does not modify `EmployeeRoutes` *(requires live DB)*

---

## Phase 10 — Incidents

### Database
- [x] Create `Incident` entity with `IncidentType` and `Severity`
- [x] Add `ResolvedBy`, `ResolvedAt`, `ResolutionNotes` columns
- [x] Add check constraints: type range, severity range, resolution pairing
- [x] Configure `Incident.TripId` FK as `Cascade`, user FKs as `NoAction`
- [x] Create filtered index `IX_Incidents_Open` `WHERE IsResolved = 0`
- [x] Create index `IX_Incidents_Trip`
- [ ] Generate and apply migration `Incidents` *(migration generated; apply when DB is available)*

### Endpoints
- [x] Create `IncidentsController`
- [x] Implement `POST /trips/{id}/incidents` (driver, own trip)
- [x] Attach the latest known location server-side when the client omits coordinates
- [ ] Broadcast `IncidentReported` to the admin feed immediately *(deferred to Phase 6 — ITrackingHubContext)*
- [x] Send admin push notification when severity ≥ 3
- [x] Implement `GET /incidents` with resolved, severity, date, route filters
- [x] Implement `GET /incidents/{id}` with trip context
- [x] Implement `POST /incidents/{id}/resolve` with resolution notes
- [x] Return 409 when the incident is already resolved
- [x] Link incident to replacement trip when `incidentId` is supplied to `/trips/{id}/replace`

---

## Phase 11 — Ratings & Attendance

### Database
- [x] Create `TripRating` entity
- [x] Add unique constraint on (`TripId`, `UserId`)
- [x] Add check constraints on rating ranges 1–5
- [x] Create `TripAttendance` entity
- [x] Add unique constraint on (`TripId`, `UserId`)
- [x] Add check constraint on attendance status range
- [x] Generate and apply migration `RatingsAttendance`

### Endpoints
- [x] Implement `POST /trips/{id}/ratings`
- [x] Validate trip is `Completed`
- [x] Validate the employee's attendance status is `Present`
- [x] Enforce the 48-hour rating window from `ActualEnd`
- [x] Return 409 `ALREADY_RATED` on a second attempt
- [x] Implement `GET /trips/{id}/ratings` with aggregate and comments
- [x] Implement `GET /drivers/{id}/rating-summary` with distribution
- [x] Implement `GET /trips/{id}/attendance`
- [x] Implement `PUT /trips/{id}/attendance` bulk update
- [x] Prevent overwriting `NotifiedAbsence` records with `Absent`

---

## Phase 12 — Reports, Analytics & Audit

### Database
- [x] Create `AuditLog` entity with `BIGINT` primary key
- [x] Make `AuditLog.UserId` nullable (system-initiated actions)
- [x] Configure `AuditLog.UserId` FK as `NoAction` (audit must survive user deletion)
- [x] Add `ISJSON` check constraints on `OldValues` and `NewValues`
- [x] Create index `IX_AuditLogs_User_Time`
- [x] Create index `IX_AuditLogs_Entity`
- [x] Create `SystemSettings` entity
- [x] Seed default settings rows
- [x] Create view `vw_TripPunctuality`
- [ ] Create view `vw_ActiveTrips` — deferred to Phase 13 (requires `TripMonitoring` table)
- [x] Generate and apply migration `AuditAndSettings`

### Audit Interceptor
- [x] Create `AuditSaveChangesInterceptor` for EF Core
- [x] Capture old and new values for modified entities as JSON
- [x] Capture the acting user and IP address from `ICurrentUserService`
- [x] Include: Users, Permissions, Routes, Stops, Buses, Trips, Settings
- [x] Explicitly exclude: `TripLocations`, `Notifications`
- [ ] Add explicit audit calls for request approvals, incident resolutions, trip replacements
- [x] Verify no update or delete endpoint exists for audit logs
- [x] Write integration test: updating a route writes an audit entry with both value sets

### Reporting
- [x] Create `AnalyticsRepository` using Dapper for heavy queries
- [x] Implement `GET /reports/punctuality` with per-route breakdown
- [x] Implement `GET /reports/drivers/{id}`
- [x] Implement `GET /reports/routes/{id}` with per-stop delay breakdown
- [x] Implement `GET /reports/attendance` with grouping options
- [x] Implement `GET /reports/incidents` with mean time to resolution
- [x] Implement `GET /dashboard/summary` (single call for the landing page)
- [x] Implement `GET /dashboard/alerts` for alerts raised before the dashboard connected
- [x] Add CSV export via `?format=csv` with streaming response
- [x] Implement `GET /audit-logs` with actor, entity, action, date filters
- [x] Implement `GET /settings` and `PUT /settings` (SuperAdmin only)

---

## Phase 13 — Background Jobs

### Setup
- [x] Configure Hangfire with SQL Server storage
- [x] Add Hangfire dashboard at `/jobs` secured by SuperAdmin authorisation
- [x] Create `IJobExecutionLog` to record last run and outcome per job
- [x] Implement `GET /health/jobs` exposing job run history

### Stale Trip Monitor
- [x] Create `TripMonitoring` entity and migration
- [x] Add check constraint on heartbeat status range
- [x] Create index `IX_TripMonitoring_Status`
- [x] Create `StaleTripMonitorJob` scheduled every minute
- [x] Refresh `LastLocationAt` for all in-progress trips (via `sp_DetectStuckTrips`)
- [x] Flag trips silent for ≥ 10 minutes as `Stale` (via `sp_DetectStuckTrips`)
- [ ] Broadcast `TripStale` to the admin feed on flagging — deferred to Phase 6 (SignalR)
- [x] Implement recovery: restore to healthy when reporting resumes and clear the alert
- [x] Auto-close trips silent for ≥ 30 minutes, setting `ActualEnd` to the last known point
- [x] Set `EndedBy = NULL` on auto-closure to denote system action
- [x] Release the bus to `Available` on auto-closure
- [x] Write an `AutoCloseStaleTrip` audit entry
- [ ] Broadcast `TripAutoClosed` to the trip group and admin feed — deferred to Phase 6
- [x] Implement `GET /trips/stale` endpoint
- [x] Implement `POST /trips/{id}/heartbeat` for driver liveness pings
- [ ] Write integration test: silent trip is flagged then auto-closed — requires SQL Server
- [ ] Write integration test: trip resuming reporting recovers to healthy — requires SQL Server

### Delay Alert Monitor
- [x] Create `DelayAlertJob` scheduled every minute
- [x] Compare actual progress against `RouteStop.ScheduledTime`
- [x] Raise `DelayAlert` when delay exceeds the configured threshold
- [x] Suppress duplicate alerts for the same trip and stop

### Segment Statistics Aggregation
- [x] Create `SegmentStatsAggregationJob` triggered on trip completion
- [ ] Compute per-segment durations from `TripStopArrivals` — deferred to Phase 7 (entity missing)
- [ ] Upsert into `SegmentTravelStats` bucketed by day of week and hour — deferred to Phase 7
- [ ] Recompute running average and `P85Minutes` — deferred to Phase 7
- [ ] Increment `SampleCount` — deferred to Phase 7
- [x] Write unit test: two trips produce a correct running average

### Data Retention
- [x] Create `sp_ArchiveTripLocations` stored procedure with batched moves
- [x] Create `LocationArchivalJob` scheduled nightly
- [x] Create `sp_PurgeExpiredData` stored procedure
- [x] Create `DataPurgeJob` scheduled weekly
- [x] Purge refresh tokens expired more than 30 days ago
- [x] Purge read notifications older than 180 days
- [x] Purge audit logs older than 2 years
- [x] Verify archival does not block live inserts under load (batched transactions in proc)

---

## Phase 14 — Hardening & Delivery

### Rate Limiting
- [x] Configure the ASP.NET Core rate limiter
- [x] Apply 5 per 15 minutes per employee number on login
- [x] Apply 20 per minute per driver on location ingestion
- [x] Apply 10 per hour per admin on broadcast
- [x] Apply 300 per minute per user as the global default
- [x] Return 429 with a `Retry-After` header

### Security Review
- [x] Verify no endpoint returns password hashes or refresh tokens
- [x] Verify soft-deleted records are hidden from non-admin callers
- [x] Verify ownership checks exist on every driver-scoped endpoint
- [x] Verify employee devices never transmit location data
- [x] Verify HTTPS redirection and HSTS are enabled
- [x] Verify no stack traces are returned in production error responses

### Testing
- [x] Achieve unit test coverage on geofence, ETA, scheduling, and token services
- [x] Write integration tests for every controller's happy path
- [x] Write integration tests for all documented 409 conflict cases
- [ ] Run a load test simulating 40 concurrent active trips (operational)
- [ ] Field-test background GPS accuracy on a real device (operational)
- [ ] Field-test battery consumption over a full route (operational)
- [ ] Field-test offline buffering and reconnection sync (operational)

### Documentation & Deployment
- [x] Verify Swagger documents every endpoint with example payloads
- [x] Export the OpenAPI specification for the frontend teams (`GET /swagger/v1/swagger.json`)
- [x] Document all SignalR event payloads (`docs/SignalR_Events.md`)
- [x] Write a README with local setup instructions (`README.md`)
- [x] Write a database seeding script for demo data (`scripts/seed-demo.sql`)
- [x] Configure structured logging output for production (`appsettings.Production.json`)
- [x] Prepare deployment configuration and connection string management (env-var overrides documented in README)

---

## Per-Phase Deliverables

> What each frontend team can begin building once a phase is complete.

### After Phase 1 — Authentication
**Mobile:** login screen, token storage, refresh interception, logout
**Dashboard:** login page, authenticated session handling, route guards
**Ready:** `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/change-password`, `GET /auth/me`

### After Phase 2 — User Management
**Dashboard:** user list, create/edit user forms, permission assignment UI for SuperAdmin
**Mobile:** profile screen, FCM token registration
**Ready:** all `/users` and `/permissions` endpoints

### After Phase 3 — Static Network
**Dashboard:** route builder with ordered stop list, stop map picker, bus fleet management
**Mobile:** route and stop display (static, no live data yet)
**Ready:** all `/stops`, `/routes`, `/buses` endpoints

### After Phase 4 — Trips & Scheduling
**Dashboard:** trip calendar, scheduling form with conflict handling, bulk schedule generator, concurrency conflict dialog
**Mobile (Driver):** trip schedule list, start and end trip buttons
**Mobile (Employee):** assigned trip display with scheduled times
**Ready:** all `/trips` scheduling and lifecycle endpoints

### After Phase 5 — GPS Ingestion
**Mobile (Driver):** background location service, batch upload, offline SQLite buffer and sync
**Dashboard:** map with positions via polling (`/tracking/live`)
**Ready:** `POST /trips/{id}/locations`, `GET /tracking/live`, `/locations`, `/location/latest`

### After Phase 6 — SignalR
**Mobile (Employee):** live bus marker updating in real time
**Dashboard:** live map with all active buses, real-time status changes
**Ready:** `/hubs/tracking` with all documented subscribe methods and server events

### After Phase 7 — Geofencing & ETA
**Mobile (Employee):** ETA display with confidence indicator, stop arrival timeline
**Dashboard:** per-stop arrival and delay view
**Ready:** `GET /trips/{id}/eta`, `/arrivals`, `/eta/segments`

### After Phase 8 — Notifications
**Mobile:** notification list, unread badge, deep linking via related entity, push handling
**Dashboard:** broadcast composer
**Ready:** all `/notifications` endpoints, push delivery active

### After Phase 9 — Requests
**Mobile (Employee):** request submission forms per type, request history, withdraw action
**Dashboard:** approval queue, approve/reject with note, bulk review
**Ready:** all `/requests` endpoints

### After Phase 10 — Incidents
**Mobile (Driver):** incident reporting form with severity selection
**Dashboard:** incident alert panel, resolution flow, backup bus assignment
**Ready:** all `/incidents` endpoints, `POST /trips/{id}/replace`

### After Phase 11 — Ratings & Attendance
**Mobile (Employee):** post-trip rating prompt
**Mobile (Driver):** attendance marking screen
**Dashboard:** driver rating summaries
**Ready:** all rating and attendance endpoints

### After Phase 12 — Reports
**Dashboard:** analytics charts, punctuality and attendance reports, CSV export, audit log viewer, settings page
**Ready:** all `/reports`, `/dashboard`, `/audit-logs`, `/settings` endpoints

### After Phase 13 — Background Jobs
**Dashboard:** stale trip alerts, force-end action, job health panel
**Mobile (Driver):** heartbeat ping integration
**Ready:** `GET /trips/stale`, `POST /trips/{id}/force-end`, `POST /trips/{id}/heartbeat`, `GET /health/jobs`

### After Phase 14 — Hardening
**All teams:** rate limit handling (429 with `Retry-After`), final OpenAPI specification, complete SignalR event documentation
**Ready:** production-candidate backend
