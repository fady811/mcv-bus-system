/* ============================================================================
   Test data seed — fills in the tables seed-demo.sql doesn't touch:
   Trips, TripAttendance, TripLocations, TripMonitoring, Incidents,
   Requests (all 4 subtypes), Notifications, AdminPermissions.

   Run AFTER seed-demo.sql (needs its routes/stops/buses/employee-route
   assignments). Reuses whatever Users already exist for employee numbers
   'admin' / 'ADM-00001' / 'DRV-00001' / 'EMP-00001' — created either by the
   app's auto-seed, seed-superadmin.sql, or via the API — rather than
   inserting its own, so it layers onto a real login session's userId.

   Idempotent at the whole-script level: if Trips already has rows, assumes
   this script already ran and does nothing further. Delete the seeded rows
   (or the whole McvBus database) to re-run from scratch.
   ============================================================================ */

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

BEGIN TRANSACTION;

IF EXISTS (SELECT 1 FROM Trips)
BEGIN
    PRINT 'Trips already has data — seed-test-data.sql already ran. Skipping.';
    COMMIT;
    RETURN;
END

/* ── Resolve prerequisites ─────────────────────────────────────────────── */

DECLARE @SuperAdmin INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'admin');
DECLARE @Admin1     INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'ADM-00001');
DECLARE @Driver1    INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00001');
DECLARE @Emp1       INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'EMP-00001');
DECLARE @Emp2       INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'EMP-00002');

DECLARE @Route1 INT = (SELECT RouteId FROM Routes WHERE RouteName = N'Nasr City - MCV');
DECLARE @Route2 INT = (SELECT RouteId FROM Routes WHERE RouteName = N'Heliopolis - MCV');
DECLARE @Stop1  INT = (SELECT StopId  FROM Stops  WHERE StopName  = 'MCV Main Gate');
DECLARE @Stop2  INT = (SELECT StopId  FROM Stops  WHERE StopName  = 'Nasr City Square');
DECLARE @Stop3  INT = (SELECT StopId  FROM Stops  WHERE StopName  = 'Heliopolis Club');
DECLARE @Bus1   INT = (SELECT BusId   FROM Buses  WHERE PlateNumber = 'DEMO-001');
DECLARE @Bus2   INT = (SELECT BusId   FROM Buses  WHERE PlateNumber = 'DEMO-002');

IF @Driver1 IS NULL OR @Emp1 IS NULL OR @Route1 IS NULL OR @Bus1 IS NULL
BEGIN
    PRINT 'ERROR: prerequisites missing — run seed-demo.sql (and seed the DRV-00001/EMP-00001 accounts) first.';
    ROLLBACK; RETURN;
END

/* ── Trips ──────────────────────────────────────────────────────────────
   A: Completed yesterday    — history + rating flow
   B: InProgress right now   — live tracking + attendance + incident
   C: Scheduled later today  — driver "next trip" highlight
   D: Cancelled today        — status-chip variety
   ─────────────────────────────────────────────────────────────────────── */

DECLARE @Yesterday DATETIME2 = DATEADD(DAY, -1, CAST(CAST(SYSUTCDATETIME() AS DATE) AS DATETIME2));

INSERT INTO Trips (RouteId, BusId, DriverId, TripDate, ScheduledStart, ActualStart, ActualEnd, Status, StartedBy, EndedBy, CreatedAt)
VALUES (@Route1, @Bus1, @Driver1,
        CAST(@Yesterday AS DATE),
        DATEADD(HOUR, 7, @Yesterday),
        DATEADD(MINUTE, 2, DATEADD(HOUR, 7, @Yesterday)),
        DATEADD(MINUTE, 38, DATEADD(HOUR, 7, @Yesterday)),
        2, @Driver1, @Driver1, DATEADD(HOUR, 7, @Yesterday));
DECLARE @TripA INT = SCOPE_IDENTITY();

INSERT INTO Trips (RouteId, BusId, DriverId, TripDate, ScheduledStart, ActualStart, Status, StartedBy, CreatedAt)
VALUES (@Route2, @Bus2, @Driver1,
        CAST(SYSUTCDATETIME() AS DATE),
        DATEADD(MINUTE, -30, SYSUTCDATETIME()),
        DATEADD(MINUTE, -28, SYSUTCDATETIME()),
        1, @Driver1, DATEADD(MINUTE, -30, SYSUTCDATETIME()));
DECLARE @TripB INT = SCOPE_IDENTITY();

INSERT INTO Trips (RouteId, BusId, DriverId, TripDate, ScheduledStart, Status, CreatedAt)
VALUES (@Route1, @Bus1, @Driver1,
        CAST(SYSUTCDATETIME() AS DATE),
        DATEADD(HOUR, 2, SYSUTCDATETIME()),
        0, SYSUTCDATETIME());
DECLARE @TripC INT = SCOPE_IDENTITY();

INSERT INTO Trips (RouteId, BusId, DriverId, TripDate, ScheduledStart, Status, CreatedAt)
VALUES (@Route1, @Bus1, @Driver1,
        CAST(SYSUTCDATETIME() AS DATE),
        DATEADD(HOUR, -1, SYSUTCDATETIME()),
        3, SYSUTCDATETIME());
DECLARE @TripD INT = SCOPE_IDENTITY();

/* ── TripAttendance — required before a rating can be submitted ───────── */

INSERT INTO TripAttendance (TripId, UserId, Status) VALUES (@TripA, @Emp1, 1); -- Present
IF @Emp2 IS NOT NULL
    INSERT INTO TripAttendance (TripId, UserId, Status) VALUES (@TripB, @Emp2, 1); -- Present

/* ── TripLocations — a short breadcrumb trail for the live trip ───────── */

INSERT INTO TripLocations (TripId, ClientPointId, Latitude, Longitude, Speed, Heading, AccuracyMeters, BatteryLevel, RecordedAt)
VALUES
    (@TripB, NEWID(), 30.0870, 31.3400, 32.5, 210, 8, 78, DATEADD(MINUTE, -20, SYSUTCDATETIME())),
    (@TripB, NEWID(), 30.0790, 31.3390, 28.0, 205, 6, 78, DATEADD(MINUTE, -10, SYSUTCDATETIME())),
    (@TripB, NEWID(), 30.0700, 31.3450, 35.2, 198, 7, 77, DATEADD(MINUTE, -2,  SYSUTCDATETIME()));

/* ── TripMonitoring — heartbeat row for the in-progress trip ──────────── */

INSERT INTO TripMonitoring (TripId, LastLocationAt, HeartbeatStatus, CheckCount)
VALUES (@TripB, DATEADD(MINUTE, -2, SYSUTCDATETIME()), 0, 4); -- 0 = Healthy

/* ── Incidents ──────────────────────────────────────────────────────────
   One open (on the live trip), one resolved (on yesterday's completed trip).
   ─────────────────────────────────────────────────────────────────────── */

INSERT INTO Incidents (TripId, DriverId, IncidentType, Severity, Description, Latitude, Longitude, ReportedAt, IsResolved)
VALUES (@TripB, @Driver1, 3, 2, N'Heavy traffic near Nasr City ring road.', 30.0790, 31.3390, DATEADD(MINUTE, -10, SYSUTCDATETIME()), 0);

INSERT INTO Incidents (TripId, DriverId, IncidentType, Severity, Description, ReportedAt, IsResolved, ResolvedBy, ResolvedAt, ResolutionNotes)
VALUES (@TripA, @Driver1, 1, 3, N'Flat tyre, changed on site - 5 min delay.',
        DATEADD(MINUTE, 15, DATEADD(HOUR, 7, @Yesterday)), 1,
        ISNULL(@Admin1, @SuperAdmin), DATEADD(MINUTE, 30, DATEADD(HOUR, 7, @Yesterday)),
        N'Spare tyre used, bus inspected before next trip.');

/* ── Requests — one of each of the 4 subtypes, for EMP-00001 ──────────── */

-- 1) RouteChange — Pending
INSERT INTO Requests (UserId, RequestType, TargetDate, Reason, Status, CreatedAt)
VALUES (@Emp1, 1, DATEADD(DAY, 1, CAST(SYSUTCDATETIME() AS DATE)), N'Moving temporarily closer to Heliopolis.', 0, SYSUTCDATETIME());
DECLARE @ReqRouteChange INT = SCOPE_IDENTITY();
IF @Route2 IS NOT NULL AND @Stop3 IS NOT NULL
    INSERT INTO RouteChangeRequests (RequestId, RequestedRouteId, RequestedStopId) VALUES (@ReqRouteChange, @Route2, @Stop3);

-- 2) Absence — Approved
INSERT INTO Requests (UserId, RequestType, TargetDate, Reason, Status, ReviewedBy, ReviewedAt, AdminNote, CreatedAt)
VALUES (@Emp1, 2, CAST(@Yesterday AS DATE), N'Doctor appointment.', 1,
        ISNULL(@Admin1, @SuperAdmin), DATEADD(HOUR, -20, SYSUTCDATETIME()), N'Approved, get well soon.',
        DATEADD(DAY, -2, SYSUTCDATETIME()));
DECLARE @ReqAbsence INT = SCOPE_IDENTITY();
INSERT INTO AbsenceRequests (RequestId, TripId, AbsenceReason) VALUES (@ReqAbsence, @TripA, 1); -- 1 = Sick

-- 3) LateArrival — Rejected (a rejection requires AdminNote)
INSERT INTO Requests (UserId, RequestType, TargetDate, Reason, Status, ReviewedBy, ReviewedAt, AdminNote, CreatedAt)
VALUES (@Emp1, 3, CAST(SYSUTCDATETIME() AS DATE), N'Traffic on the ring road.', 2,
        ISNULL(@Admin1, @SuperAdmin), DATEADD(HOUR, -1, SYSUTCDATETIME()), N'Too frequent this month - please plan ahead.',
        DATEADD(HOUR, -3, SYSUTCDATETIME()));
DECLARE @ReqLateArrival INT = SCOPE_IDENTITY();
INSERT INTO LateArrivalRequests (RequestId, ExpectedArrivalTime) VALUES (@ReqLateArrival, '08:30:00');

-- 4) TemporaryStopChange — Pending
INSERT INTO Requests (UserId, RequestType, TargetDate, Reason, Status, CreatedAt)
VALUES (@Emp1, 4, DATEADD(DAY, 2, CAST(SYSUTCDATETIME() AS DATE)), N'Staying at a relative''s place that week.', 0, SYSUTCDATETIME());
DECLARE @ReqStopChange INT = SCOPE_IDENTITY();
IF @Stop1 IS NOT NULL
    INSERT INTO StopChangeRequests (RequestId, RequestedStopId) VALUES (@ReqStopChange, @Stop1);

/* ── Notifications — mixed types and read states for EMP-00001 ────────── */

INSERT INTO Notifications (UserId, NotificationType, Title, Body, RelatedEntityType, RelatedEntityId, IsRead, CreatedAt) VALUES
    (@Emp1, 1, N'Bus approaching', N'Your bus is 2 stops away.', 'Trip', @TripB, 0, DATEADD(MINUTE, -5, SYSUTCDATETIME())),
    (@Emp1, 2, N'Bus delayed', N'Your bus is running about 8 minutes late.', 'Trip', @TripB, 0, DATEADD(MINUTE, -15, SYSUTCDATETIME())),
    (@Emp1, 4, N'Request approved', N'Your absence request was approved.', 'Request', @ReqAbsence, 1, DATEADD(HOUR, -20, SYSUTCDATETIME())),
    (@Emp1, 4, N'Request rejected', N'Your late arrival request was rejected.', 'Request', @ReqLateArrival, 0, DATEADD(HOUR, -1, SYSUTCDATETIME())),
    (@Emp1, 5, N'Rate your trip', N'How was your ride yesterday? Tap to rate the trip and driver.', 'Trip', @TripA, 1, DATEADD(HOUR, -18, SYSUTCDATETIME())),
    (@Emp1, 6, N'Schedule change', N'Bus timings will shift by 10 minutes starting next week.', NULL, NULL, 0, DATEADD(DAY, -1, SYSUTCDATETIME()));

/* ── AdminPermissions — give ADM-00001 something to test the dashboard with ── */

IF @Admin1 IS NOT NULL AND @SuperAdmin IS NOT NULL
BEGIN
    INSERT INTO AdminPermissions (UserId, PermissionId, GrantedBy, GrantedAt)
    SELECT @Admin1, p.PermissionId, @SuperAdmin, SYSUTCDATETIME()
    FROM Permissions p
    WHERE p.PermissionKey IN (
        'ManageUsers', 'ManageBuses', 'ManageRoutes', 'ScheduleTrips',
        'ApproveRequests', 'HandleIncidents', 'ViewReports', 'ViewLiveMap', 'BroadcastNotify'
    )
    AND NOT EXISTS (
        SELECT 1 FROM AdminPermissions ap WHERE ap.UserId = @Admin1 AND ap.PermissionId = p.PermissionId
    );
END

COMMIT;
PRINT 'Test data seed complete: 4 trips, attendance, locations, monitoring, 2 incidents, 4 requests, 6 notifications, admin permissions.';
