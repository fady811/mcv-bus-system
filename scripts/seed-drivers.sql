-- ============================================================
-- seed-drivers.sql  -- Test driver accounts + trip history
-- Target: McvBusDb
-- Run: sqlcmd -S localhost -d McvBusDb -E -No -C -i scripts\seed-drivers.sql
-- Idempotent: safe to run multiple times.
-- ============================================================
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
BEGIN TRY
BEGIN TRANSACTION;

DECLARE @D2     INT;
DECLARE @D3     INT;
DECLARE @D4     INT;
DECLARE @D5     INT;
DECLARE @T_D2   INT;
DECLARE @T_D3   INT;
DECLARE @T_D4   INT;
DECLARE @T_D5   INT;
DECLARE @Emp1   INT;
DECLARE @Emp2   INT;
DECLARE @d      INT;
DECLARE @Tom    DATE;
DECLARE @NowUtc DATETIME2 = GETUTCDATE();

-- ── 1. Driver Users (RoleId 3 = Driver) ───────────────────────
IF NOT EXISTS (SELECT 1 FROM Users WHERE EmployeeNumber = 'DRV-00002')
BEGIN
    INSERT INTO Users
        (FullName, PasswordHash, EmployeeNumber, PhoneNumber,
         RoleId, CanSelectOwnRoute, IsActive, CreatedAt)
    VALUES
        ('Ahmed Kamal',  '$2a$12$PLACEHOLDER2', 'DRV-00002', '+201001112222', 3, 0, 1, DATEADD(DAY,-90,@NowUtc)),
        ('Sara Hassan',  '$2a$12$PLACEHOLDER3', 'DRV-00003', '+201001113333', 3, 0, 1, DATEADD(DAY,-80,@NowUtc)),
        ('Moustafa Ali', '$2a$12$PLACEHOLDER4', 'DRV-00004', '+201001114444', 3, 0, 1, DATEADD(DAY,-70,@NowUtc)),
        ('Nadia Fawzy',  '$2a$12$PLACEHOLDER5', 'DRV-00005', '+201001115555', 3, 1, 1, DATEADD(DAY,-60,@NowUtc));
END

SET @D2 = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00002');
SET @D3 = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00003');
SET @D4 = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00004');
SET @D5 = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00005');

-- ── 2. Completed trips -- every 4 days for the last 28 days ──

-- Driver @D2 (Route 1, Bus 1)
SET @d = -28;
WHILE @d <= -1
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM Trips
        WHERE DriverId = @D2
          AND ScheduledStart = DATEADD(HOUR,7,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))
    )
    INSERT INTO Trips
        (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,ActualStart,ActualEnd,CreatedAt)
    VALUES
        (1,1,@D2,
         CAST(DATEADD(DAY,@d,CAST(@NowUtc AS DATE)) AS DATE),
         2, -- Completed
         DATEADD(HOUR, 7, DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),
         DATEADD(MINUTE, 5, DATEADD(HOUR,7,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))),
         DATEADD(MINUTE,65, DATEADD(HOUR,7,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))),
         DATEADD(HOUR, 7, DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));
    SET @d = @d + 4;
END

-- Driver @D3 (Route 2, Bus 2)
SET @d = -27;
WHILE @d <= -1
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM Trips
        WHERE DriverId = @D3
          AND ScheduledStart = DATEADD(HOUR,8,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))
    )
    INSERT INTO Trips
        (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,ActualStart,ActualEnd,CreatedAt)
    VALUES
        (2,2,@D3,
         CAST(DATEADD(DAY,@d,CAST(@NowUtc AS DATE)) AS DATE),
         2,
         DATEADD(HOUR, 8, DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),
         DATEADD(MINUTE, 2, DATEADD(HOUR,8,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))),
         DATEADD(MINUTE,70, DATEADD(HOUR,8,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))),
         DATEADD(HOUR, 8, DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));
    SET @d = @d + 4;
END

-- Driver @D4 (Route 3, Bus 3)
SET @d = -26;
WHILE @d <= -1
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM Trips
        WHERE DriverId = @D4
          AND ScheduledStart = DATEADD(HOUR,7,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))
    )
    INSERT INTO Trips
        (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,ActualStart,ActualEnd,CreatedAt)
    VALUES
        (3,3,@D4,
         CAST(DATEADD(DAY,@d,CAST(@NowUtc AS DATE)) AS DATE),
         2,
         DATEADD(HOUR, 7, DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),
         DATEADD(MINUTE, 8, DATEADD(HOUR,7,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))),
         DATEADD(MINUTE,75, DATEADD(HOUR,7,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))),
         DATEADD(HOUR, 7, DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));
    SET @d = @d + 4;
END

-- Driver @D5 (Route 4, Bus 4)
SET @d = -25;
WHILE @d <= -1
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM Trips
        WHERE DriverId = @D5
          AND ScheduledStart = DATEADD(HOUR,9,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))
    )
    INSERT INTO Trips
        (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,ActualStart,ActualEnd,CreatedAt)
    VALUES
        (4,4,@D5,
         CAST(DATEADD(DAY,@d,CAST(@NowUtc AS DATE)) AS DATE),
         2,
         DATEADD(HOUR, 9, DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),
         DATEADD(MINUTE, 1, DATEADD(HOUR,9,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))),
         DATEADD(MINUTE,60, DATEADD(HOUR,9,DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)))),
         DATEADD(HOUR, 9, DATEADD(DAY,@d,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));
    SET @d = @d + 4;
END

-- ── 3. InProgress trip for @D2 (today) ───────────────────────
IF NOT EXISTS (SELECT 1 FROM Trips WHERE DriverId=@D2 AND Status=1)
    INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,ActualStart,CreatedAt)
    VALUES (1,1,@D2,
        CAST(@NowUtc AS DATE),
        1, -- InProgress
        DATEADD(HOUR,7,CAST(CAST(@NowUtc AS DATE) AS DATETIME2)),
        DATEADD(MINUTE,3,DATEADD(HOUR,7,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),
        @NowUtc);

-- ── 4. Scheduled trips tomorrow ──────────────────────────────
SET @Tom = DATEADD(DAY,1,CAST(@NowUtc AS DATE));

IF NOT EXISTS (SELECT 1 FROM Trips WHERE DriverId=@D2 AND Status=0 AND ScheduledStart>=CAST(@Tom AS DATETIME2))
    INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,CreatedAt)
    VALUES (1,1,@D2,@Tom,0,DATEADD(HOUR,7,CAST(@Tom AS DATETIME2)),@NowUtc);

IF NOT EXISTS (SELECT 1 FROM Trips WHERE DriverId=@D3 AND Status=0 AND ScheduledStart>=CAST(@Tom AS DATETIME2))
    INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,CreatedAt)
    VALUES (2,2,@D3,@Tom,0,DATEADD(HOUR,8,CAST(@Tom AS DATETIME2)),@NowUtc);

IF NOT EXISTS (SELECT 1 FROM Trips WHERE DriverId=@D4 AND Status=0 AND ScheduledStart>=CAST(@Tom AS DATETIME2))
    INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,CreatedAt)
    VALUES (3,3,@D4,@Tom,0,DATEADD(HOUR,7,CAST(@Tom AS DATETIME2)),@NowUtc);

IF NOT EXISTS (SELECT 1 FROM Trips WHERE DriverId=@D5 AND Status=0 AND ScheduledStart>=CAST(@Tom AS DATETIME2))
    INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,Status,ScheduledStart,CreatedAt)
    VALUES (4,4,@D5,@Tom,0,DATEADD(HOUR,9,CAST(@Tom AS DATETIME2)),@NowUtc);

-- ── 5. Incidents on one completed trip per driver ─────────────
SET @T_D2 = (SELECT TOP 1 TripId FROM Trips WHERE DriverId=@D2 AND Status=2 ORDER BY TripId);
SET @T_D3 = (SELECT TOP 1 TripId FROM Trips WHERE DriverId=@D3 AND Status=2 ORDER BY TripId);
SET @T_D4 = (SELECT TOP 1 TripId FROM Trips WHERE DriverId=@D4 AND Status=2 ORDER BY TripId);
SET @T_D5 = (SELECT TOP 1 TripId FROM Trips WHERE DriverId=@D5 AND Status=2 ORDER BY TripId DESC);

-- Resolved incidents require ResolvedBy + ResolvedAt (CHK_Incidents_Resolution).
-- Use a SuperAdmin/Admin as the resolver if one exists, else the driver's own id.
DECLARE @Resolver INT = (SELECT TOP 1 UserId FROM Users WHERE RoleId IN (1,2) AND IsActive=1 ORDER BY UserId);

IF @T_D2 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId=@T_D2)
    INSERT INTO Incidents (TripId,DriverId,IncidentType,Severity,Description,ReportedAt,IsResolved,ResolvedBy,ResolvedAt)
    VALUES (@T_D2,@D2,3,2,N'Heavy traffic near company gate',
        DATEADD(HOUR,7,DATEADD(DAY,-28,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),
        1, ISNULL(@Resolver,@D2), DATEADD(HOUR,8,DATEADD(DAY,-28,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));

IF @T_D3 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId=@T_D3)
    INSERT INTO Incidents (TripId,DriverId,IncidentType,Severity,Description,ReportedAt,IsResolved,ResolvedBy,ResolvedAt)
    VALUES (@T_D3,@D3,1,3,N'Flat tyre on Ring Road',
        DATEADD(HOUR,8,DATEADD(DAY,-27,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),
        1, ISNULL(@Resolver,@D3), DATEADD(HOUR,9,DATEADD(DAY,-27,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));

IF @T_D4 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId=@T_D4)
    INSERT INTO Incidents (TripId,DriverId,IncidentType,Severity,Description,ReportedAt,IsResolved,ResolvedBy,ResolvedAt)
    VALUES (@T_D4,@D4,4,1,N'Passenger left bag on bus',
        DATEADD(HOUR,7,DATEADD(DAY,-26,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),
        1, ISNULL(@Resolver,@D4), DATEADD(HOUR,8,DATEADD(DAY,-26,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));

IF @T_D5 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId=@T_D5)
    INSERT INTO Incidents (TripId,DriverId,IncidentType,Severity,Description,ReportedAt,IsResolved)
    VALUES (@T_D5,@D5,2,4,N'Minor side-mirror scrape at parking bay',
        DATEADD(HOUR,9,DATEADD(DAY,-4,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))),0);

-- ── 6. Ratings + Attendance ───────────────────────────────────
SET @Emp1 = (SELECT TOP 1 UserId FROM Users WHERE RoleId=4 AND IsActive=1 ORDER BY UserId);
SET @Emp2 = (SELECT TOP 1 UserId FROM Users WHERE RoleId=4 AND IsActive=1 AND UserId<>ISNULL(@Emp1,0) ORDER BY UserId);

IF @Emp1 IS NOT NULL AND @T_D2 IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM TripRatings WHERE TripId=@T_D2 AND UserId=@Emp1)
    INSERT INTO TripRatings (TripId,UserId,TripRating,DriverRating,Comment,CreatedAt)
    VALUES (@T_D2,@Emp1,5,5,N'Smooth and on time',
        DATEADD(HOUR,9,DATEADD(DAY,-28,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));

IF @Emp2 IS NOT NULL AND @T_D3 IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM TripRatings WHERE TripId=@T_D3 AND UserId=@Emp2)
    INSERT INTO TripRatings (TripId,UserId,TripRating,DriverRating,Comment,CreatedAt)
    VALUES (@T_D3,@Emp2,3,4,N'Late but driver communicated well',
        DATEADD(HOUR,10,DATEADD(DAY,-27,CAST(CAST(@NowUtc AS DATE) AS DATETIME2))));

IF @Emp1 IS NOT NULL AND @T_D2 IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM TripAttendance WHERE TripId=@T_D2 AND UserId=@Emp1)
    INSERT INTO TripAttendance (TripId,UserId,Status) VALUES (@T_D2,@Emp1,1);

IF @Emp2 IS NOT NULL AND @T_D2 IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM TripAttendance WHERE TripId=@T_D2 AND UserId=@Emp2)
    INSERT INTO TripAttendance (TripId,UserId,Status) VALUES (@T_D2,@Emp2,1);

COMMIT TRANSACTION;
PRINT '--- Seed completed successfully ---';

-- Verification
SELECT UserId, FullName, EmployeeNumber FROM Users
WHERE EmployeeNumber IN ('DRV-00002','DRV-00003','DRV-00004','DRV-00005');

SELECT u.EmployeeNumber, t.Status, COUNT(*) AS TripCount
FROM Trips t JOIN Users u ON t.DriverId=u.UserId
WHERE u.EmployeeNumber IN ('DRV-00002','DRV-00003','DRV-00004','DRV-00005')
GROUP BY u.EmployeeNumber, t.Status
ORDER BY u.EmployeeNumber, t.Status;

SELECT i.IncidentId, u.EmployeeNumber, i.IncidentType, i.Severity, i.IsResolved
FROM Incidents i
JOIN Trips t    ON i.TripId = t.TripId
JOIN Users u    ON t.DriverId = u.UserId
WHERE u.EmployeeNumber IN ('DRV-00002','DRV-00003','DRV-00004','DRV-00005');

END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    PRINT 'ERROR ' + CAST(ERROR_NUMBER() AS VARCHAR) + ': ' + ERROR_MESSAGE();
    THROW;
END CATCH
