/* ============================================================================
   MCV Smart Employee Bus Management System
   SQL Server schema — complete DDL
   ----------------------------------------------------------------------------
   Ordering: lookup tables -> core entities -> operational tables ->
             workflow tables -> constraints -> indexes -> seed data
   ============================================================================ */

CREATE DATABASE McvBusSystem;
GO
USE McvBusSystem;
GO

/* ============================================================================
   SECTION 1 — IDENTITY & ACCESS
   ============================================================================ */

CREATE TABLE Roles (
    RoleId          TINYINT         NOT NULL PRIMARY KEY,
    RoleName        NVARCHAR(20)    NOT NULL,
    CONSTRAINT UQ_Roles_RoleName UNIQUE (RoleName)
);
GO

CREATE TABLE Permissions (
    PermissionId    INT             IDENTITY(1,1) PRIMARY KEY,
    PermissionKey   NVARCHAR(60)    NOT NULL,
    Description     NVARCHAR(200)   NULL,
    CONSTRAINT UQ_Permissions_Key UNIQUE (PermissionKey)
);
GO

CREATE TABLE Users (
    UserId              INT             IDENTITY(1,1) PRIMARY KEY,
    EmployeeNumber      NVARCHAR(20)    NOT NULL,
    FullName            NVARCHAR(100)   NOT NULL,
    PasswordHash        NVARCHAR(MAX)   NOT NULL,
    PhoneNumber         NVARCHAR(20)    NULL,
    RoleId              TINYINT         NOT NULL,
    DefaultStopId       INT             NULL,   -- FK added after Stops exists
    CanSelectOwnRoute   BIT             NOT NULL DEFAULT 0,
    FcmToken            NVARCHAR(MAX)   NULL,
    IsActive            BIT             NOT NULL DEFAULT 1,
    LastLoginAt         DATETIME2       NULL,
    CreatedAt           DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt           DATETIME2       NULL,
    DeletedAt           DATETIME2       NULL,
    DeletedBy           INT             NULL,
    RowVersion          ROWVERSION,

    CONSTRAINT UQ_Users_EmployeeNumber UNIQUE (EmployeeNumber),
    CONSTRAINT FK_Users_Roles   FOREIGN KEY (RoleId)    REFERENCES Roles(RoleId)  ON DELETE NO ACTION,
    CONSTRAINT FK_Users_Deleter FOREIGN KEY (DeletedBy) REFERENCES Users(UserId)  ON DELETE NO ACTION,

    -- Deletion is all-or-nothing: never a timestamp without an actor.
    CONSTRAINT CHK_Users_DeletionPaired CHECK (
        (DeletedAt IS NULL AND DeletedBy IS NULL) OR
        (DeletedAt IS NOT NULL AND DeletedBy IS NOT NULL)
    ),
    -- A deleted user can never be active. The reverse is allowed:
    -- an inactive-but-not-deleted user is someone on leave or suspended.
    CONSTRAINT CHK_Users_DeletedImpliesInactive CHECK (
        DeletedAt IS NULL OR IsActive = 0
    )
);
GO

CREATE TABLE AdminPermissions (
    UserId          INT         NOT NULL,
    PermissionId    INT         NOT NULL,
    GrantedBy       INT         NOT NULL,
    GrantedAt       DATETIME2   NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_AdminPermissions PRIMARY KEY (UserId, PermissionId),
    CONSTRAINT FK_AdminPermissions_User   FOREIGN KEY (UserId)       REFERENCES Users(UserId)             ON DELETE CASCADE,
    CONSTRAINT FK_AdminPermissions_Perm   FOREIGN KEY (PermissionId) REFERENCES Permissions(PermissionId) ON DELETE CASCADE,
    CONSTRAINT FK_AdminPermissions_Granter FOREIGN KEY (GrantedBy)   REFERENCES Users(UserId)             ON DELETE NO ACTION
);
GO

CREATE TABLE RefreshTokens (
    Id                  BIGINT          IDENTITY(1,1) PRIMARY KEY,
    UserId              INT             NOT NULL,
    TokenHash           NVARCHAR(200)   NOT NULL,
    ExpiresAt           DATETIME2       NOT NULL,
    RevokedAt           DATETIME2       NULL,
    ReplacedByTokenId   BIGINT          NULL,
    DeviceInfo          NVARCHAR(200)   NULL,
    CreatedAt           DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT UQ_RefreshTokens_Hash UNIQUE (TokenHash),
    CONSTRAINT FK_RefreshTokens_User FOREIGN KEY (UserId) REFERENCES Users(UserId) ON DELETE CASCADE,
    CONSTRAINT FK_RefreshTokens_Replacement FOREIGN KEY (ReplacedByTokenId) REFERENCES RefreshTokens(Id) ON DELETE NO ACTION
);
GO

/* ============================================================================
   SECTION 2 — NETWORK: STOPS & ROUTES
   ============================================================================ */

CREATE TABLE Stops (
    StopId          INT             IDENTITY(1,1) PRIMARY KEY,
    StopName        NVARCHAR(100)   NOT NULL,
    Latitude        DECIMAL(10,7)   NOT NULL,
    Longitude       DECIMAL(10,7)   NOT NULL,
    GeofenceRadius  INT             NOT NULL DEFAULT 500,
    CreatedAt       DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),
    DeletedAt       DATETIME2       NULL,
    DeletedBy       INT             NULL,
    RowVersion      ROWVERSION,

    CONSTRAINT FK_Stops_Deleter FOREIGN KEY (DeletedBy) REFERENCES Users(UserId) ON DELETE NO ACTION,
    CONSTRAINT CHK_Stops_Latitude  CHECK (Latitude  BETWEEN -90  AND 90),
    CONSTRAINT CHK_Stops_Longitude CHECK (Longitude BETWEEN -180 AND 180),
    CONSTRAINT CHK_Stops_Radius    CHECK (GeofenceRadius BETWEEN 100 AND 2000)
);
GO

ALTER TABLE Users ADD CONSTRAINT FK_Users_DefaultStop
    FOREIGN KEY (DefaultStopId) REFERENCES Stops(StopId) ON DELETE NO ACTION;
GO

CREATE TABLE Routes (
    RouteId     INT             IDENTITY(1,1) PRIMARY KEY,
    RouteName   NVARCHAR(100)   NOT NULL,
    Direction   TINYINT         NOT NULL,   -- 1 Outbound, 2 Return
    IsActive    BIT             NOT NULL DEFAULT 1,
    CreatedAt   DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),
    DeletedAt   DATETIME2       NULL,
    DeletedBy   INT             NULL,
    RowVersion  ROWVERSION,

    CONSTRAINT FK_Routes_Deleter FOREIGN KEY (DeletedBy) REFERENCES Users(UserId) ON DELETE NO ACTION,
    CONSTRAINT CHK_Routes_Direction CHECK (Direction IN (1,2))
);
GO

-- A route name must be unique only among routes that still exist.
-- A filtered unique index expresses this; a plain UNIQUE constraint would
-- block ever reusing the name of a retired route.
CREATE UNIQUE INDEX UQ_Routes_Name_Active
    ON Routes (RouteName, Direction)
    WHERE DeletedAt IS NULL;
GO

CREATE TABLE RouteStops (
    RouteStopId     INT     IDENTITY(1,1) PRIMARY KEY,
    RouteId         INT     NOT NULL,
    StopId          INT     NOT NULL,
    StopOrder       INT     NOT NULL,
    ScheduledTime   TIME    NOT NULL,

    CONSTRAINT FK_RouteStops_Route FOREIGN KEY (RouteId) REFERENCES Routes(RouteId) ON DELETE CASCADE,
    CONSTRAINT FK_RouteStops_Stop  FOREIGN KEY (StopId)  REFERENCES Stops(StopId)   ON DELETE NO ACTION,
    CONSTRAINT UQ_RouteStops_Route_Stop  UNIQUE (RouteId, StopId),
    CONSTRAINT UQ_RouteStops_Route_Order UNIQUE (RouteId, StopOrder),
    CONSTRAINT CHK_RouteStops_Order CHECK (StopOrder >= 1)
);
GO

CREATE TABLE EmployeeRoutes (
    UserId          INT     NOT NULL,
    RouteId         INT     NOT NULL,
    StopId          INT     NOT NULL,
    AssignedByAdmin BIT     NOT NULL DEFAULT 1,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_EmployeeRoutes PRIMARY KEY (UserId, RouteId),
    CONSTRAINT FK_EmployeeRoutes_User  FOREIGN KEY (UserId)  REFERENCES Users(UserId)   ON DELETE CASCADE,
    CONSTRAINT FK_EmployeeRoutes_Route FOREIGN KEY (RouteId) REFERENCES Routes(RouteId) ON DELETE NO ACTION,
    CONSTRAINT FK_EmployeeRoutes_Stop  FOREIGN KEY (StopId)  REFERENCES Stops(StopId)   ON DELETE NO ACTION
);
GO

/* ============================================================================
   SECTION 3 — FLEET & TRIPS
   ============================================================================ */

CREATE TABLE Buses (
    BusId       INT             IDENTITY(1,1) PRIMARY KEY,
    PlateNumber NVARCHAR(20)    NOT NULL,
    Capacity    INT             NOT NULL,
    IsBackup    BIT             NOT NULL DEFAULT 0,
    Status      TINYINT         NOT NULL DEFAULT 0,  -- 0 Available,1 OnTrip,2 Maintenance,3 OutOfService
    CreatedAt   DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),
    DeletedAt   DATETIME2       NULL,
    DeletedBy   INT             NULL,
    RowVersion  ROWVERSION,

    CONSTRAINT FK_Buses_Deleter FOREIGN KEY (DeletedBy) REFERENCES Users(UserId) ON DELETE NO ACTION,
    CONSTRAINT CHK_Buses_Status   CHECK (Status IN (0,1,2,3)),
    CONSTRAINT CHK_Buses_Capacity CHECK (Capacity BETWEEN 1 AND 120)
);
GO

CREATE UNIQUE INDEX UQ_Buses_Plate_Active
    ON Buses (PlateNumber)
    WHERE DeletedAt IS NULL;
GO

CREATE TABLE Trips (
    TripId          INT         IDENTITY(1,1) PRIMARY KEY,
    RouteId         INT         NOT NULL,
    BusId           INT         NOT NULL,
    DriverId        INT         NOT NULL,
    TripDate        DATE        NOT NULL,
    ScheduledStart  DATETIME2   NOT NULL,
    ActualStart     DATETIME2   NULL,
    ActualEnd       DATETIME2   NULL,
    Status          TINYINT     NOT NULL DEFAULT 0,  -- 0 Scheduled,1 InProgress,2 Completed,3 Cancelled,4 Stale
    StartedBy       INT         NULL,
    EndedBy         INT         NULL,
    ReplacedTripId  INT         NULL,
    CreatedAt       DATETIME2   NOT NULL DEFAULT SYSUTCDATETIME(),
    RowVersion      ROWVERSION,

    CONSTRAINT FK_Trips_Route    FOREIGN KEY (RouteId)        REFERENCES Routes(RouteId) ON DELETE NO ACTION,
    CONSTRAINT FK_Trips_Bus      FOREIGN KEY (BusId)          REFERENCES Buses(BusId)    ON DELETE NO ACTION,
    CONSTRAINT FK_Trips_Driver   FOREIGN KEY (DriverId)       REFERENCES Users(UserId)   ON DELETE NO ACTION,
    CONSTRAINT FK_Trips_StartedBy FOREIGN KEY (StartedBy)     REFERENCES Users(UserId)   ON DELETE NO ACTION,
    CONSTRAINT FK_Trips_EndedBy  FOREIGN KEY (EndedBy)        REFERENCES Users(UserId)   ON DELETE NO ACTION,
    -- NO ACTION is mandatory here: a self-referencing cascade is rejected by
    -- SQL Server, and a replaced trip must never disappear from the record.
    CONSTRAINT FK_Trips_Replaced FOREIGN KEY (ReplacedTripId) REFERENCES Trips(TripId)   ON DELETE NO ACTION,

    CONSTRAINT CHK_Trips_Status CHECK (Status IN (0,1,2,3,4)),

    -- A trip cannot end without having started.
    CONSTRAINT CHK_Trips_EndRequiresStart CHECK (
        ActualEnd IS NULL OR ActualStart IS NOT NULL
    ),
    -- If both exist, the end must follow the start.
    CONSTRAINT CHK_Trips_EndAfterStart CHECK (
        ActualEnd IS NULL OR ActualStart IS NULL OR ActualEnd >= ActualStart
    ),
    -- An in-progress or completed trip must have a start timestamp.
    CONSTRAINT CHK_Trips_StatusConsistency CHECK (
        (Status IN (0,3)) OR ActualStart IS NOT NULL
    ),
    -- A trip cannot be its own replacement.
    CONSTRAINT CHK_Trips_NoSelfReplace CHECK (
        ReplacedTripId IS NULL OR ReplacedTripId <> TripId
    )
);
GO

/* NOTE — a constraint deliberately NOT added:

       CHECK (ActualStart >= ScheduledStart)

   This would forbid an early departure. Early departures are legitimate:
   a driver whose passengers have all boarded may leave a minute or two
   ahead of schedule. Enforcing this would reject the INSERT and the trip
   would fail to start at all. Early departure is reported, not prevented. */

/* ============================================================================
   SECTION 4 — LOCATION STREAM & ARRIVALS
   ============================================================================ */

CREATE TABLE TripLocations (
    LocationId      BIGINT          IDENTITY(1,1) PRIMARY KEY,
    TripId          INT             NOT NULL,
    ClientPointId   NVARCHAR(50)    NOT NULL,
    Latitude        DECIMAL(10,7)   NOT NULL,
    Longitude       DECIMAL(10,7)   NOT NULL,
    Speed           DECIMAL(5,2)    NULL,
    Heading         DECIMAL(5,2)    NULL,
    AccuracyMeters  DECIMAL(6,2)    NULL,
    BatteryLevel    TINYINT         NULL,
    RecordedAt      DATETIME2       NOT NULL,
    ReceivedAt      DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),
    IsSynced        BIT             NOT NULL DEFAULT 1,

    CONSTRAINT FK_TripLocations_Trip FOREIGN KEY (TripId) REFERENCES Trips(TripId) ON DELETE CASCADE,
    -- Makes batch upload idempotent: a replayed point is rejected by the
    -- database itself, not merely by application logic.
    CONSTRAINT UQ_TripLocations_ClientPoint UNIQUE (TripId, ClientPointId),
    CONSTRAINT CHK_TripLocations_Latitude  CHECK (Latitude  BETWEEN -90  AND 90),
    CONSTRAINT CHK_TripLocations_Longitude CHECK (Longitude BETWEEN -180 AND 180),
    CONSTRAINT CHK_TripLocations_Speed     CHECK (Speed IS NULL OR Speed BETWEEN 0 AND 200),
    CONSTRAINT CHK_TripLocations_Heading   CHECK (Heading IS NULL OR Heading BETWEEN 0 AND 360),
    CONSTRAINT CHK_TripLocations_Battery   CHECK (BatteryLevel IS NULL OR BatteryLevel BETWEEN 0 AND 100)
);
GO

CREATE TABLE TripStopArrivals (
    Id                  INT         IDENTITY(1,1) PRIMARY KEY,
    TripId              INT         NOT NULL,
    StopId              INT         NOT NULL,
    EnteredGeofenceAt   DATETIME2   NOT NULL,
    ArrivedAt           DATETIME2   NULL,
    LeftAt              DATETIME2   NULL,
    DwellSeconds        AS (CASE WHEN LeftAt IS NOT NULL AND ArrivedAt IS NOT NULL
                                 THEN DATEDIFF(SECOND, ArrivedAt, LeftAt) END) PERSISTED,
    DelayMinutes        INT         NULL,

    CONSTRAINT FK_TripStopArrivals_Trip FOREIGN KEY (TripId) REFERENCES Trips(TripId) ON DELETE CASCADE,
    CONSTRAINT FK_TripStopArrivals_Stop FOREIGN KEY (StopId) REFERENCES Stops(StopId) ON DELETE NO ACTION,
    -- One arrival per stop per trip. This is what makes geofence hysteresis
    -- safe: even if the engine misfires, the database refuses a duplicate.
    CONSTRAINT UQ_TripStopArrivals UNIQUE (TripId, StopId),
    CONSTRAINT CHK_TripStopArrivals_Sequence CHECK (
        (ArrivedAt IS NULL OR ArrivedAt >= EnteredGeofenceAt) AND
        (LeftAt    IS NULL OR ArrivedAt IS NULL OR LeftAt >= ArrivedAt)
    )
);
GO

/* Trip liveness monitoring — supports automatic detection of abandoned trips */
CREATE TABLE TripMonitoring (
    TripId              INT         NOT NULL PRIMARY KEY,
    LastLocationAt      DATETIME2   NULL,
    HeartbeatStatus     TINYINT     NOT NULL DEFAULT 0,  -- 0 Healthy,1 Stale,2 Abandoned
    StaleSince          DATETIME2   NULL,
    AdminNotifiedAt     DATETIME2   NULL,
    CheckCount          INT         NOT NULL DEFAULT 0,

    CONSTRAINT FK_TripMonitoring_Trip FOREIGN KEY (TripId) REFERENCES Trips(TripId) ON DELETE CASCADE,
    CONSTRAINT CHK_TripMonitoring_Status CHECK (HeartbeatStatus IN (0,1,2))
);
GO

/* ============================================================================
   SECTION 5 — WORKFLOWS: REQUESTS & INCIDENTS

   Requests use Class Table Inheritance: a base table holding everything every
   request type shares, plus one subtype table per type carrying its own
   fields as real, foreign-key-constrained columns. This replaces the earlier
   JSON metadata approach — a new request type now costs one small table
   rather than losing referential integrity across all of them.
   ============================================================================ */

CREATE TABLE Requests (
    RequestId       INT             IDENTITY(1,1) PRIMARY KEY,
    UserId          INT             NOT NULL,
    RequestType     TINYINT         NOT NULL,  -- 1 RouteChange,2 Absence,3 LateArrival,4 TempStopChange
    TargetDate      DATE            NOT NULL,
    Reason          NVARCHAR(500)   NULL,
    Status          TINYINT         NOT NULL DEFAULT 0,  -- 0 Pending,1 Approved,2 Rejected,3 Cancelled
    ReviewedBy      INT             NULL,
    ReviewedAt      DATETIME2       NULL,
    AdminNote       NVARCHAR(500)   NULL,
    CreatedAt       DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),
    RowVersion      ROWVERSION,

    CONSTRAINT FK_Requests_User     FOREIGN KEY (UserId)     REFERENCES Users(UserId) ON DELETE CASCADE,
    -- NO ACTION: two cascade paths into Users would be rejected by SQL Server.
    CONSTRAINT FK_Requests_Reviewer FOREIGN KEY (ReviewedBy) REFERENCES Users(UserId) ON DELETE NO ACTION,

    CONSTRAINT CHK_Requests_Type   CHECK (RequestType IN (1,2,3,4)),
    CONSTRAINT CHK_Requests_Status CHECK (Status IN (0,1,2,3)),
    -- A reviewed request must record both who and when; a pending one neither.
    CONSTRAINT CHK_Requests_ReviewPaired CHECK (
        (Status = 0 AND ReviewedBy IS NULL AND ReviewedAt IS NULL) OR
        (Status = 3) OR
        (Status IN (1,2) AND ReviewedBy IS NOT NULL AND ReviewedAt IS NOT NULL)
    ),
    -- A rejection must be explained.
    CONSTRAINT CHK_Requests_RejectionNote CHECK (
        Status <> 2 OR AdminNote IS NOT NULL
    )
);
GO

CREATE TABLE RouteChangeRequests (
    RequestId       INT NOT NULL PRIMARY KEY,
    RequestedRouteId INT NOT NULL,
    RequestedStopId  INT NOT NULL,

    CONSTRAINT FK_RouteChangeRequests_Base  FOREIGN KEY (RequestId)        REFERENCES Requests(RequestId) ON DELETE CASCADE,
    CONSTRAINT FK_RouteChangeRequests_Route FOREIGN KEY (RequestedRouteId) REFERENCES Routes(RouteId)     ON DELETE NO ACTION,
    CONSTRAINT FK_RouteChangeRequests_Stop  FOREIGN KEY (RequestedStopId)  REFERENCES Stops(StopId)       ON DELETE NO ACTION
);
GO

CREATE TABLE AbsenceRequests (
    RequestId       INT     NOT NULL PRIMARY KEY,
    TripId          INT     NULL,
    AbsenceReason   TINYINT NOT NULL DEFAULT 3,  -- 1 Sick,2 Personal,3 Other

    CONSTRAINT FK_AbsenceRequests_Base FOREIGN KEY (RequestId) REFERENCES Requests(RequestId) ON DELETE CASCADE,
    CONSTRAINT FK_AbsenceRequests_Trip FOREIGN KEY (TripId)    REFERENCES Trips(TripId)       ON DELETE NO ACTION,
    CONSTRAINT CHK_AbsenceRequests_Reason CHECK (AbsenceReason IN (1,2,3))
);
GO

CREATE TABLE LateArrivalRequests (
    RequestId               INT     NOT NULL PRIMARY KEY,
    ExpectedArrivalTime     TIME    NOT NULL,

    CONSTRAINT FK_LateArrivalRequests_Base FOREIGN KEY (RequestId) REFERENCES Requests(RequestId) ON DELETE CASCADE
);
GO

CREATE TABLE StopChangeRequests (
    RequestId       INT NOT NULL PRIMARY KEY,
    RequestedStopId INT NOT NULL,

    CONSTRAINT FK_StopChangeRequests_Base FOREIGN KEY (RequestId)       REFERENCES Requests(RequestId) ON DELETE CASCADE,
    CONSTRAINT FK_StopChangeRequests_Stop FOREIGN KEY (RequestedStopId) REFERENCES Stops(StopId)       ON DELETE NO ACTION
);
GO

CREATE TABLE Incidents (
    IncidentId      INT             IDENTITY(1,1) PRIMARY KEY,
    TripId          INT             NOT NULL,
    DriverId        INT             NOT NULL,
    IncidentType    TINYINT         NOT NULL,  -- 1 Breakdown,2 Accident,3 Traffic,4 Other
    Severity        TINYINT         NOT NULL DEFAULT 2,  -- 1 Low .. 4 Critical
    Description     NVARCHAR(1000)  NULL,
    Latitude        DECIMAL(10,7)   NULL,
    Longitude       DECIMAL(10,7)   NULL,
    ReportedAt      DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),
    IsResolved      BIT             NOT NULL DEFAULT 0,
    ResolvedBy      INT             NULL,
    ResolvedAt      DATETIME2       NULL,
    ResolutionNotes NVARCHAR(1000)  NULL,

    CONSTRAINT FK_Incidents_Trip     FOREIGN KEY (TripId)     REFERENCES Trips(TripId) ON DELETE CASCADE,
    CONSTRAINT FK_Incidents_Driver   FOREIGN KEY (DriverId)   REFERENCES Users(UserId) ON DELETE NO ACTION,
    CONSTRAINT FK_Incidents_Resolver FOREIGN KEY (ResolvedBy) REFERENCES Users(UserId) ON DELETE NO ACTION,

    CONSTRAINT CHK_Incidents_Type     CHECK (IncidentType IN (1,2,3,4)),
    CONSTRAINT CHK_Incidents_Severity CHECK (Severity IN (1,2,3,4)),
    CONSTRAINT CHK_Incidents_Resolution CHECK (
        (IsResolved = 0 AND ResolvedBy IS NULL AND ResolvedAt IS NULL) OR
        (IsResolved = 1 AND ResolvedBy IS NOT NULL AND ResolvedAt IS NOT NULL)
    )
);
GO

/* ============================================================================
   SECTION 6 — FEEDBACK, ATTENDANCE, NOTIFICATIONS
   ============================================================================ */

CREATE TABLE TripRatings (
    RatingId        INT             IDENTITY(1,1) PRIMARY KEY,
    TripId          INT             NOT NULL,
    UserId          INT             NOT NULL,
    TripRating      TINYINT         NOT NULL,
    DriverRating    TINYINT         NOT NULL,
    Comment         NVARCHAR(500)   NULL,
    CreatedAt       DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_TripRatings_Trip FOREIGN KEY (TripId) REFERENCES Trips(TripId) ON DELETE CASCADE,
    CONSTRAINT FK_TripRatings_User FOREIGN KEY (UserId) REFERENCES Users(UserId) ON DELETE NO ACTION,
    CONSTRAINT UQ_TripRatings UNIQUE (TripId, UserId),
    CONSTRAINT CHK_TripRatings_Trip   CHECK (TripRating   BETWEEN 1 AND 5),
    CONSTRAINT CHK_TripRatings_Driver CHECK (DriverRating BETWEEN 1 AND 5)
);
GO

CREATE TABLE TripAttendance (
    Id      INT     IDENTITY(1,1) PRIMARY KEY,
    TripId  INT     NOT NULL,
    UserId  INT     NOT NULL,
    Status  TINYINT NOT NULL DEFAULT 0,  -- 0 Unknown,1 Present,2 Absent,3 NotifiedAbsence

    CONSTRAINT FK_TripAttendance_Trip FOREIGN KEY (TripId) REFERENCES Trips(TripId) ON DELETE CASCADE,
    CONSTRAINT FK_TripAttendance_User FOREIGN KEY (UserId) REFERENCES Users(UserId) ON DELETE NO ACTION,
    CONSTRAINT UQ_TripAttendance UNIQUE (TripId, UserId),
    CONSTRAINT CHK_TripAttendance_Status CHECK (Status IN (0,1,2,3))
);
GO

CREATE TABLE Notifications (
    NotificationId      BIGINT          IDENTITY(1,1) PRIMARY KEY,
    UserId              INT             NOT NULL,
    NotificationType    TINYINT         NOT NULL,  -- 1 Arrival..6 Broadcast
    Title               NVARCHAR(150)   NOT NULL,
    Body                NVARCHAR(500)   NOT NULL,
    RelatedEntityType   NVARCHAR(30)    NULL,
    RelatedEntityId     INT             NULL,
    IsRead              BIT             NOT NULL DEFAULT 0,
    CreatedAt           DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_Notifications_User FOREIGN KEY (UserId) REFERENCES Users(UserId) ON DELETE CASCADE,
    CONSTRAINT CHK_Notifications_Type CHECK (NotificationType BETWEEN 1 AND 6)
);
GO

CREATE TABLE NotificationDelivery (
    Id              BIGINT          IDENTITY(1,1) PRIMARY KEY,
    NotificationId  BIGINT          NOT NULL,
    FcmMessageId    NVARCHAR(100)   NULL,
    Status          TINYINT         NOT NULL DEFAULT 0,  -- 0 Pending,1 Sent,2 Delivered,3 Failed
    FailureCode     NVARCHAR(100)   NULL,
    SentAt          DATETIME2       NULL,
    DeliveredAt     DATETIME2       NULL,

    CONSTRAINT FK_NotificationDelivery_Notification
        FOREIGN KEY (NotificationId) REFERENCES Notifications(NotificationId) ON DELETE CASCADE,
    CONSTRAINT CHK_NotificationDelivery_Status CHECK (Status IN (0,1,2,3))
);
GO

/* ============================================================================
   SECTION 7 — GOVERNANCE & DERIVED DATA
   ============================================================================ */

CREATE TABLE AuditLogs (
    AuditLogId  BIGINT          IDENTITY(1,1) PRIMARY KEY,
    UserId      INT             NULL,           -- NULL for system-initiated actions
    Action      NVARCHAR(50)    NOT NULL,
    Entity      NVARCHAR(50)    NOT NULL,
    EntityId    NVARCHAR(50)    NOT NULL,
    OldValues   NVARCHAR(MAX)   NULL,
    NewValues   NVARCHAR(MAX)   NULL,
    IpAddress   NVARCHAR(45)    NULL,
    UserAgent   NVARCHAR(255)   NULL,
    CreatedAt   DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),

    -- NO ACTION, deliberately: an audit trail that disappears when the user
    -- who created it is deleted defeats the purpose of having one.
    CONSTRAINT FK_AuditLogs_User FOREIGN KEY (UserId) REFERENCES Users(UserId) ON DELETE NO ACTION,
    CONSTRAINT CHK_AuditLogs_JsonOld CHECK (OldValues IS NULL OR ISJSON(OldValues) = 1),
    CONSTRAINT CHK_AuditLogs_JsonNew CHECK (NewValues IS NULL OR ISJSON(NewValues) = 1)
);
GO

CREATE TABLE SegmentTravelStats (
    FromStopId      INT             NOT NULL,
    ToStopId        INT             NOT NULL,
    DayOfWeek       TINYINT         NOT NULL,   -- 0 Sunday .. 6 Saturday
    HourSlot        TINYINT         NOT NULL,   -- 0..23
    AvgMinutes      DECIMAL(6,2)    NOT NULL,
    P85Minutes      DECIMAL(6,2)    NULL,
    SampleCount     INT             NOT NULL DEFAULT 0,
    UpdatedAt       DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_SegmentTravelStats PRIMARY KEY (FromStopId, ToStopId, DayOfWeek, HourSlot),
    CONSTRAINT FK_SegmentTravelStats_From FOREIGN KEY (FromStopId) REFERENCES Stops(StopId) ON DELETE NO ACTION,
    CONSTRAINT FK_SegmentTravelStats_To   FOREIGN KEY (ToStopId)   REFERENCES Stops(StopId) ON DELETE NO ACTION,
    CONSTRAINT CHK_SegmentTravelStats_Day  CHECK (DayOfWeek BETWEEN 0 AND 6),
    CONSTRAINT CHK_SegmentTravelStats_Hour CHECK (HourSlot  BETWEEN 0 AND 23),
    CONSTRAINT CHK_SegmentTravelStats_Distinct CHECK (FromStopId <> ToStopId)
);
GO

CREATE TABLE SystemSettings (
    SettingKey      NVARCHAR(60)    NOT NULL PRIMARY KEY,
    SettingValue    NVARCHAR(200)   NOT NULL,
    UpdatedBy       INT             NULL,
    UpdatedAt       DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_SystemSettings_User FOREIGN KEY (UpdatedBy) REFERENCES Users(UserId) ON DELETE NO ACTION
);
GO

/* Archive table for aged-out location points */
CREATE TABLE TripLocationsHistory (
    LocationId      BIGINT          NOT NULL PRIMARY KEY,
    TripId          INT             NOT NULL,
    Latitude        DECIMAL(10,7)   NOT NULL,
    Longitude       DECIMAL(10,7)   NOT NULL,
    Speed           DECIMAL(5,2)    NULL,
    RecordedAt      DATETIME2       NOT NULL,
    ArchivedAt      DATETIME2       NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

/* ============================================================================
   SECTION 8 — INDEXES

   Every index below answers a specific query the application actually issues.
   Indexes are not free: each one slows every INSERT into its table, which
   matters most for TripLocations.
   ============================================================================ */

-- The single most frequent read: replay or tail a trip's GPS trail.
CREATE INDEX IX_TripLocations_Trip_Recorded
    ON TripLocations (TripId, RecordedAt DESC)
    INCLUDE (Latitude, Longitude, Speed, Heading, AccuracyMeters);
GO

-- Offline sync reconciliation.
CREATE INDEX IX_TripLocations_Unsynced
    ON TripLocations (TripId)
    WHERE IsSynced = 0;
GO

-- Admin live map: filtered so the index stays tiny regardless of history size.
CREATE INDEX IX_Trips_Active
    ON Trips (Status, ScheduledStart)
    INCLUDE (RouteId, BusId, DriverId, ActualStart)
    WHERE Status IN (0, 1, 4);
GO

-- Reporting over a date range.
CREATE INDEX IX_Trips_Date_Status
    ON Trips (TripDate, Status)
    INCLUDE (RouteId, DriverId, ScheduledStart, ActualStart, ActualEnd);
GO

-- Driver's own schedule.
CREATE INDEX IX_Trips_Driver_Date ON Trips (DriverId, TripDate);
-- Double-booking checks when scheduling.
CREATE INDEX IX_Trips_Bus_Date    ON Trips (BusId, TripDate);
CREATE INDEX IX_Trips_Route_Date  ON Trips (RouteId, TripDate);
GO

-- Punctuality reporting reads arrivals, never the raw GPS trail.
CREATE INDEX IX_TripStopArrivals_Stop ON TripStopArrivals (StopId, ArrivedAt);
GO

-- Admin approval queue: oldest pending first.
CREATE INDEX IX_Requests_Pending
    ON Requests (Status, CreatedAt)
    INCLUDE (UserId, RequestType, TargetDate)
    WHERE Status = 0;
GO

CREATE INDEX IX_Requests_User_Date ON Requests (UserId, TargetDate DESC);
GO

-- Open incidents dashboard.
CREATE INDEX IX_Incidents_Open
    ON Incidents (Severity DESC, ReportedAt DESC)
    WHERE IsResolved = 0;
GO

CREATE INDEX IX_Incidents_Trip ON Incidents (TripId);
GO

-- Notification bell: unread only.
CREATE INDEX IX_Notifications_User_Unread
    ON Notifications (UserId, CreatedAt DESC)
    WHERE IsRead = 0;
GO

-- Stuck-trip monitor sweep.
CREATE INDEX IX_TripMonitoring_Status
    ON TripMonitoring (HeartbeatStatus, LastLocationAt);
GO

-- Audit log lookups, by actor and by subject.
CREATE INDEX IX_AuditLogs_User_Time   ON AuditLogs (UserId, CreatedAt DESC);
CREATE INDEX IX_AuditLogs_Entity      ON AuditLogs (Entity, EntityId, CreatedAt DESC);
GO

-- Login path.
CREATE INDEX IX_RefreshTokens_User_Active
    ON RefreshTokens (UserId, ExpiresAt)
    WHERE RevokedAt IS NULL;
GO

CREATE INDEX IX_EmployeeRoutes_Route ON EmployeeRoutes (RouteId, StopId);
GO

/* ============================================================================
   SECTION 9 — STUCK TRIP DETECTION

   Without this, a driver whose phone dies leaves a trip InProgress forever:
   the bus stays flagged OnTrip and cannot be scheduled, and the dashboard
   shows a vehicle that is not actually running.
   ============================================================================ */

CREATE PROCEDURE sp_DetectStuckTrips
    @StaleAfterMinutes      INT = 10,
    @AbandonAfterMinutes    INT = 30
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Now DATETIME2 = SYSUTCDATETIME();

    -- Refresh the last-seen timestamp for every running trip.
    MERGE TripMonitoring AS tgt
    USING (
        SELECT t.TripId, MAX(l.RecordedAt) AS LastLocationAt
        FROM Trips t
        LEFT JOIN TripLocations l ON l.TripId = t.TripId
        WHERE t.Status = 1
        GROUP BY t.TripId
    ) AS src ON tgt.TripId = src.TripId
    WHEN MATCHED THEN
        UPDATE SET LastLocationAt = src.LastLocationAt,
                   CheckCount     = tgt.CheckCount + 1
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (TripId, LastLocationAt) VALUES (src.TripId, src.LastLocationAt);

    -- Mark as stale: running, but silent for longer than the threshold.
    UPDATE m
    SET HeartbeatStatus = 1,
        StaleSince      = COALESCE(m.StaleSince, @Now)
    FROM TripMonitoring m
    JOIN Trips t ON t.TripId = m.TripId
    WHERE t.Status = 1
      AND m.HeartbeatStatus = 0
      AND DATEDIFF(MINUTE, COALESCE(m.LastLocationAt, t.ActualStart), @Now) >= @StaleAfterMinutes;

    -- Recovered: a stale trip that started reporting again.
    UPDATE m
    SET HeartbeatStatus = 0, StaleSince = NULL, AdminNotifiedAt = NULL
    FROM TripMonitoring m
    WHERE m.HeartbeatStatus = 1
      AND DATEDIFF(MINUTE, m.LastLocationAt, @Now) < @StaleAfterMinutes;

    -- Abandoned: close the trip, using the last known position as its end.
    BEGIN TRANSACTION;

        UPDATE t
        SET Status    = 2,                                  -- Completed
            ActualEnd = COALESCE(m.LastLocationAt, @Now),
            EndedBy   = NULL                                -- NULL denotes system closure
        FROM Trips t
        JOIN TripMonitoring m ON m.TripId = t.TripId
        WHERE t.Status = 1
          AND DATEDIFF(MINUTE, COALESCE(m.LastLocationAt, t.ActualStart), @Now) >= @AbandonAfterMinutes;

        UPDATE m
        SET HeartbeatStatus = 2
        FROM TripMonitoring m
        JOIN Trips t ON t.TripId = m.TripId
        WHERE t.Status = 2 AND m.HeartbeatStatus = 1;

        -- Release the buses so they can be scheduled again.
        UPDATE b
        SET Status = 0
        FROM Buses b
        WHERE b.Status = 1
          AND NOT EXISTS (SELECT 1 FROM Trips t WHERE t.BusId = b.BusId AND t.Status = 1);

        INSERT INTO AuditLogs (UserId, Action, Entity, EntityId, NewValues)
        SELECT NULL, 'AutoCloseStaleTrip', 'Trip', CAST(t.TripId AS NVARCHAR(50)),
               (SELECT t.TripId AS tripId, t.ActualEnd AS closedAt FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)
        FROM Trips t
        JOIN TripMonitoring m ON m.TripId = t.TripId
        WHERE m.HeartbeatStatus = 2 AND m.AdminNotifiedAt IS NULL;

    COMMIT TRANSACTION;
END;
GO

/* ============================================================================
   SECTION 10 — DATA ARCHIVAL
   ============================================================================ */

CREATE PROCEDURE sp_ArchiveTripLocations
    @RetentionDays INT = 90,
    @BatchSize     INT = 5000
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Cutoff DATETIME2 = DATEADD(DAY, -@RetentionDays, SYSUTCDATETIME());
    DECLARE @Moved INT = 1;

    -- Batched so the operation never holds a long transaction or a table lock.
    WHILE @Moved > 0
    BEGIN
        BEGIN TRANSACTION;

            INSERT INTO TripLocationsHistory (LocationId, TripId, Latitude, Longitude, Speed, RecordedAt)
            SELECT TOP (@BatchSize) LocationId, TripId, Latitude, Longitude, Speed, RecordedAt
            FROM TripLocations
            WHERE RecordedAt < @Cutoff
            ORDER BY LocationId;

            SET @Moved = @@ROWCOUNT;

            DELETE FROM TripLocations
            WHERE LocationId IN (SELECT LocationId FROM TripLocationsHistory);

        COMMIT TRANSACTION;
    END
END;
GO

CREATE PROCEDURE sp_PurgeExpiredData
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM RefreshTokens
    WHERE ExpiresAt < DATEADD(DAY, -30, SYSUTCDATETIME());

    DELETE FROM Notifications
    WHERE CreatedAt < DATEADD(DAY, -180, SYSUTCDATETIME()) AND IsRead = 1;

    DELETE FROM AuditLogs
    WHERE CreatedAt < DATEADD(YEAR, -2, SYSUTCDATETIME());
END;
GO

/* ============================================================================
   SECTION 11 — SEED DATA
   ============================================================================ */

INSERT INTO Roles (RoleId, RoleName) VALUES
    (1, 'SuperAdmin'), (2, 'Admin'), (3, 'Driver'), (4, 'Employee');
GO

INSERT INTO Permissions (PermissionKey, Description) VALUES
    ('ManageUsers',        'Create, edit and deactivate user accounts'),
    ('ManageBuses',        'Manage the vehicle fleet'),
    ('ManageRoutes',       'Define routes, stops and schedules'),
    ('ScheduleTrips',      'Create and modify trip assignments'),
    ('ApproveRequests',    'Approve or reject employee requests'),
    ('HandleIncidents',    'Respond to incidents and assign backup buses'),
    ('ViewReports',        'Access analytics and reporting'),
    ('ViewLiveMap',        'Monitor live vehicle positions'),
    ('BroadcastNotify',    'Send broadcast notifications'),
    ('ManagePermissions',  'Grant and revoke administrator permissions'),
    ('ViewAuditLogs',      'Read the system audit trail');
GO

INSERT INTO SystemSettings (SettingKey, SettingValue) VALUES
    ('DelayAlertThresholdMinutes', '10'),
    ('DefaultGeofenceRadius',      '500'),
    ('LocationIntervalSeconds',    '12'),
    ('RatingWindowHours',          '48'),
    ('EtaCacheSeconds',            '30'),
    ('StaleTripMinutes',           '10'),
    ('AbandonTripMinutes',         '30'),
    ('AccessTokenMinutes',         '5'),
    ('EtaMinSampleCount',          '10');
GO

/* ============================================================================
   SECTION 12 — REPORTING VIEWS
   ============================================================================ */

CREATE VIEW vw_TripPunctuality AS
SELECT
    t.TripId,
    t.TripDate,
    t.RouteId,
    r.RouteName,
    t.DriverId,
    u.FullName AS DriverName,
    t.ScheduledStart,
    t.ActualStart,
    DATEDIFF(MINUTE, t.ScheduledStart, t.ActualStart) AS StartDelayMinutes,
    CASE WHEN DATEDIFF(MINUTE, t.ScheduledStart, t.ActualStart) <= 5
         THEN 1 ELSE 0 END AS IsOnTime,
    t.Status
FROM Trips t
JOIN Routes r ON r.RouteId = t.RouteId
JOIN Users  u ON u.UserId  = t.DriverId
WHERE t.Status = 2 AND t.ActualStart IS NOT NULL;
GO

CREATE VIEW vw_ActiveTrips AS
SELECT
    t.TripId, t.RouteId, r.RouteName, t.BusId, b.PlateNumber,
    t.DriverId, u.FullName AS DriverName,
    t.ScheduledStart, t.ActualStart,
    m.LastLocationAt, m.HeartbeatStatus,
    DATEDIFF(MINUTE, t.ScheduledStart, COALESCE(t.ActualStart, SYSUTCDATETIME())) AS DelayMinutes
FROM Trips t
JOIN Routes r ON r.RouteId = t.RouteId
JOIN Buses  b ON b.BusId   = t.BusId
JOIN Users  u ON u.UserId  = t.DriverId
LEFT JOIN TripMonitoring m ON m.TripId = t.TripId
WHERE t.Status IN (0, 1);
GO
