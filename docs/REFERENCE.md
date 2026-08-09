# Quick Reference

Constants, enums, and conventions. Keep this open while implementing.

## Enums

```csharp
public enum RoleName      { SuperAdmin = 1, Admin = 2, Driver = 3, Employee = 4 }
public enum TripStatus    { Scheduled = 0, InProgress = 1, Completed = 2, Cancelled = 3, Stale = 4 }
public enum BusStatus     { Available = 0, OnTrip = 1, UnderMaintenance = 2, OutOfService = 3 }
public enum RouteDirection{ Outbound = 1, Return = 2 }
public enum RequestType   { RouteChange = 1, Absence = 2, LateArrival = 3, TemporaryStopChange = 4 }
public enum RequestStatus { Pending = 0, Approved = 1, Rejected = 2, Cancelled = 3 }
public enum IncidentType  { Breakdown = 1, Accident = 2, Traffic = 3, Other = 4 }
public enum Severity      { Low = 1, Medium = 2, High = 3, Critical = 4 }
public enum NotificationType { Arrival = 1, Delay = 2, Incident = 3, Approval = 4, Reminder = 5, Broadcast = 6 }
public enum AttendanceStatus { Unknown = 0, Present = 1, Absent = 2, NotifiedAbsence = 3 }
public enum HeartbeatStatus  { Healthy = 0, Stale = 1, Abandoned = 2 }
public enum AbsenceReason    { Sick = 1, Personal = 2, Other = 3 }
```

## Permission Keys

```csharp
public static class Permissions
{
    public const string ManageUsers       = "ManageUsers";
    public const string ManageBuses       = "ManageBuses";
    public const string ManageRoutes      = "ManageRoutes";
    public const string ScheduleTrips     = "ScheduleTrips";
    public const string ApproveRequests   = "ApproveRequests";
    public const string HandleIncidents   = "HandleIncidents";
    public const string ViewReports       = "ViewReports";
    public const string ViewLiveMap       = "ViewLiveMap";
    public const string BroadcastNotify   = "BroadcastNotify";
    public const string ManagePermissions = "ManagePermissions";
    public const string ViewAuditLogs     = "ViewAuditLogs";
}
```

SuperAdmin bypasses all permission checks — implement this **inside the authorisation handler**, not by granting every permission to the account.

## Error Codes

```csharp
public static class ErrorCodes
{
    // Auth
    public const string InvalidCredentials   = "INVALID_CREDENTIALS";
    public const string AccountDeactivated   = "ACCOUNT_DEACTIVATED";
    public const string TokenReuseDetected   = "TOKEN_REUSE_DETECTED";

    // Scheduling
    public const string ResourceDoubleBooked = "RESOURCE_DOUBLE_BOOKED";
    public const string BusUnavailable       = "BUS_UNAVAILABLE";
    public const string RouteNameTaken       = "ROUTE_NAME_TAKEN";
    public const string StopInUse            = "STOP_IN_USE";

    // Trip lifecycle
    public const string TripAlreadyStarted   = "TRIP_ALREADY_STARTED";
    public const string TripNotInProgress    = "TRIP_NOT_IN_PROGRESS";
    public const string TripAlreadyEnded     = "TRIP_ALREADY_ENDED";
    public const string TripStale            = "TRIP_STALE";

    // Requests
    public const string DuplicateRequest     = "DUPLICATE_REQUEST";
    public const string RequestAlreadyReviewed = "REQUEST_ALREADY_REVIEWED";

    // Ratings
    public const string AlreadyRated         = "ALREADY_RATED";
    public const string RatingWindowClosed   = "RATING_WINDOW_CLOSED";

    // General
    public const string ConcurrencyConflict  = "CONCURRENCY_CONFLICT";
}
```

## System Settings Keys

Stored in the `SystemSettings` table, editable by SuperAdmin via `PUT /settings`.

| Key | Default | Meaning |
|---|---|---|
| `DelayAlertThresholdMinutes` | 10 | Delay before an admin alert fires |
| `DefaultGeofenceRadius` | 500 | Metres, for new stops |
| `LocationIntervalSeconds` | 12 | Driver app sampling interval |
| `RatingWindowHours` | 48 | Window to rate a completed trip |
| `EtaCacheSeconds` | 30 | ETA cache lifetime |
| `StaleTripMinutes` | 10 | Silence before a trip is flagged stale |
| `AbandonTripMinutes` | 30 | Silence before auto-closure |
| `AccessTokenMinutes` | 5 | JWT lifetime |
| `EtaMinSampleCount` | 10 | Samples before historical ETA is trusted |

## SignalR Events

Groups: `trip-{tripId}` · `admin-feed`

| Event | Payload | To |
|---|---|---|
| `LocationUpdated` | `tripId, latitude, longitude, speed, heading, recordedAt` | trip group |
| `TripStarted` | `tripId, routeId, actualStart, delayMinutes` | trip + admin |
| `TripEnded` | `tripId, actualEnd, totalDelayMinutes` | trip + admin |
| `StopArrived` | `tripId, stopId, arrivedAt, delayMinutes` | trip + admin |
| `EtaUpdated` | `tripId, stopId, etaMinutes, confidence` | trip group |
| `DelayAlert` | `tripId, routeName, delayMinutes, currentStop` | admin |
| `IncidentReported` | `incidentId, tripId, type, severity, latitude, longitude` | admin |
| `TripReplaced` | `originalTripId, newTripId, reason` | both trips + admin |
| `RequestSubmitted` | `requestId, employeeName, requestType` | admin |
| `TripStale` | `tripId, routeName, lastSeenAt, silentMinutes` | admin |
| `TripAutoClosed` | `tripId, closedAt, reason` | trip + admin |

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /auth/login` | 5 per employee number per 15 min |
| `POST /trips/{id}/locations` | 20/min per driver |
| `POST /notifications/broadcast` | 10/hour per admin |
| Everything else authenticated | 300/min per user |

## Retention

| Data | Retention |
|---|---|
| `TripLocations` | 90 days live, then archived |
| `TripStopArrivals` | Indefinite (small, basis of all reporting) |
| `AuditLogs` | 2 years |
| `Notifications` | 180 days (read only) |
| `RefreshTokens` | Purged 30 days after expiry |

## Geofence Thresholds

| Transition | Condition |
|---|---|
| entered | `distance <= radius` AND `accuracy <= 100 m` |
| arrived | `speed < 5 km/h` for 2 consecutive points inside |
| left | `distance > radius * 1.2` |

Backstop: `UNIQUE (TripId, StopId)` on `TripStopArrivals`.
