/* ============================================================================
   Driver test-data seed — run AFTER seed-superadmin.sql + seed-demo.sql.

   Adds:
     • 4 extra drivers  (DRV-00002 … DRV-00005)
     • 3 extra routes   (6 Cairo pickup areas → MCV, + 1 return route)
     • 10 extra stops
     • 4 extra buses (mix of sizes, one backup, one under maintenance)
     • Trips across the last 30 days covering every Status:
         Completed (most), Cancelled, Stale (1), InProgress (1),
         Scheduled (today + tomorrow)
     • TripMonitoring rows for InProgress and Stale trips
     • TripStopArrivals for completed trips
     • Incidents (open + resolved, all types + severities)
     • TripRatings on completed trips
     • TripAttendance rows (mix of Present / Absent / NotifiedAbsence)
     • AuditLog entries for trip lifecycle events

   Passwords: same hash as seed-demo.sql → "Demo@1234"
   ============================================================================ */

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
BEGIN TRANSACTION;

-- ── Guards ───────────────────────────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM Roles WHERE RoleName = 'Driver')
BEGIN
    PRINT 'ERROR: run migrations + seed-superadmin.sql first.';
    ROLLBACK; RETURN;
END

DECLARE @PwdHash NVARCHAR(MAX) =
    'AQAAAAIAAYagAAAAEMxoVNXXnwFj9boo0AfoUKWI8s4JzUcQvkowm051CXeYEwfJoHBYm9lUEv47QfSqTQ==';

-- Grab the SuperAdmin id for audit log / GrantedBy references
DECLARE @SysId INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'SYS-00001');
DECLARE @AdminId INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'ADM-00001');

-- ── Extra stops ───────────────────────────────────────────────────────────────
--  Cairo metro area landmarks
DECLARE @S_MCV         INT = (SELECT StopId FROM Stops WHERE StopName = 'MCV Main Gate');
DECLARE @S_NasrCity    INT = (SELECT StopId FROM Stops WHERE StopName = 'Nasr City Square');
DECLARE @S_Heliopolis  INT = (SELECT StopId FROM Stops WHERE StopName = 'Heliopolis Club');

-- New stops
IF NOT EXISTS (SELECT 1 FROM Stops WHERE StopName = 'Maadi Metro')
    INSERT INTO Stops (StopName, Latitude, Longitude, GeofenceRadius)
    VALUES ('Maadi Metro', 29.9603, 31.2503, 400);
DECLARE @S_Maadi INT = (SELECT StopId FROM Stops WHERE StopName = 'Maadi Metro');

IF NOT EXISTS (SELECT 1 FROM Stops WHERE StopName = 'Dokki Square')
    INSERT INTO Stops (StopName, Latitude, Longitude, GeofenceRadius)
    VALUES ('Dokki Square', 30.0357, 31.2131, 500);
DECLARE @S_Dokki INT = (SELECT StopId FROM Stops WHERE StopName = 'Dokki Square');

IF NOT EXISTS (SELECT 1 FROM Stops WHERE StopName = 'Zamalek Bridge')
    INSERT INTO Stops (StopName, Latitude, Longitude, GeofenceRadius)
    VALUES ('Zamalek Bridge', 30.0626, 31.2209, 500);
DECLARE @S_Zamalek INT = (SELECT StopId FROM Stops WHERE StopName = 'Zamalek Bridge');

IF NOT EXISTS (SELECT 1 FROM Stops WHERE StopName = 'Shubra El Kheima')
    INSERT INTO Stops (StopName, Latitude, Longitude, GeofenceRadius)
    VALUES ('Shubra El Kheima', 30.1216, 31.2448, 500);
DECLARE @S_Shubra INT = (SELECT StopId FROM Stops WHERE StopName = 'Shubra El Kheima');

IF NOT EXISTS (SELECT 1 FROM Stops WHERE StopName = '6th of October City')
    INSERT INTO Stops (StopName, Latitude, Longitude, GeofenceRadius)
    VALUES ('6th of October City', 29.9337, 30.9194, 600);
DECLARE @S_October INT = (SELECT StopId FROM Stops WHERE StopName = '6th of October City');

IF NOT EXISTS (SELECT 1 FROM Stops WHERE StopName = 'New Cairo Gate')
    INSERT INTO Stops (StopName, Latitude, Longitude, GeofenceRadius)
    VALUES ('New Cairo Gate', 30.0254, 31.4700, 500);
DECLARE @S_NewCairo INT = (SELECT StopId FROM Stops WHERE StopName = 'New Cairo Gate');

IF NOT EXISTS (SELECT 1 FROM Stops WHERE StopName = 'Ain Shams University')
    INSERT INTO Stops (StopName, Latitude, Longitude, GeofenceRadius)
    VALUES ('Ain Shams University', 30.0721, 31.3368, 450);
DECLARE @S_AinShams INT = (SELECT StopId FROM Stops WHERE StopName = 'Ain Shams University');

-- ── Extra routes ──────────────────────────────────────────────────────────────
DECLARE @R_Maadi INT, @R_Dokki INT, @R_Shubra INT,
        @R_October INT, @R_NewCairo INT, @R_ReturnNasr INT;

IF NOT EXISTS (SELECT 1 FROM Routes WHERE RouteName = N'Maadi - MCV' AND DeletedAt IS NULL)
    INSERT INTO Routes (RouteName, Direction, IsActive)
    VALUES (N'Maadi - MCV', 1, 1);
SET @R_Maadi = (SELECT RouteId FROM Routes WHERE RouteName = N'Maadi - MCV' AND DeletedAt IS NULL);

IF NOT EXISTS (SELECT 1 FROM Routes WHERE RouteName = N'Dokki - MCV' AND DeletedAt IS NULL)
    INSERT INTO Routes (RouteName, Direction, IsActive)
    VALUES (N'Dokki - MCV', 1, 1);
SET @R_Dokki = (SELECT RouteId FROM Routes WHERE RouteName = N'Dokki - MCV' AND DeletedAt IS NULL);

IF NOT EXISTS (SELECT 1 FROM Routes WHERE RouteName = N'Shubra - MCV' AND DeletedAt IS NULL)
    INSERT INTO Routes (RouteName, Direction, IsActive)
    VALUES (N'Shubra - MCV', 1, 1);
SET @R_Shubra = (SELECT RouteId FROM Routes WHERE RouteName = N'Shubra - MCV' AND DeletedAt IS NULL);

IF NOT EXISTS (SELECT 1 FROM Routes WHERE RouteName = N'October - MCV' AND DeletedAt IS NULL)
    INSERT INTO Routes (RouteName, Direction, IsActive)
    VALUES (N'October - MCV', 1, 1);
SET @R_October = (SELECT RouteId FROM Routes WHERE RouteName = N'October - MCV' AND DeletedAt IS NULL);

IF NOT EXISTS (SELECT 1 FROM Routes WHERE RouteName = N'New Cairo - MCV' AND DeletedAt IS NULL)
    INSERT INTO Routes (RouteName, Direction, IsActive)
    VALUES (N'New Cairo - MCV', 1, 1);
SET @R_NewCairo = (SELECT RouteId FROM Routes WHERE RouteName = N'New Cairo - MCV' AND DeletedAt IS NULL);

-- Outbound return route (Direction = 2)
IF NOT EXISTS (SELECT 1 FROM Routes WHERE RouteName = N'MCV - Nasr City' AND DeletedAt IS NULL)
    INSERT INTO Routes (RouteName, Direction, IsActive)
    VALUES (N'MCV - Nasr City', 2, 1);
SET @R_ReturnNasr = (SELECT RouteId FROM Routes WHERE RouteName = N'MCV - Nasr City' AND DeletedAt IS NULL);

-- Route stops
IF @R_Maadi IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Maadi AND StopId = @S_Maadi)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Maadi, @S_Maadi, 1, '00:00:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Maadi AND StopId = @S_Zamalek)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Maadi, @S_Zamalek, 2, '00:20:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Maadi AND StopId = @S_MCV)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Maadi, @S_MCV, 3, '00:50:00');
END

IF @R_Dokki IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Dokki AND StopId = @S_Dokki)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Dokki, @S_Dokki, 1, '00:00:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Dokki AND StopId = @S_Zamalek)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Dokki, @S_Zamalek, 2, '00:15:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Dokki AND StopId = @S_MCV)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Dokki, @S_MCV, 3, '00:40:00');
END

IF @R_Shubra IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Shubra AND StopId = @S_Shubra)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Shubra, @S_Shubra, 1, '00:00:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Shubra AND StopId = @S_AinShams)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Shubra, @S_AinShams, 2, '00:12:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_Shubra AND StopId = @S_MCV)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_Shubra, @S_MCV, 3, '00:30:00');
END

IF @R_October IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_October AND StopId = @S_October)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_October, @S_October, 1, '00:00:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_October AND StopId = @S_Dokki)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_October, @S_Dokki, 2, '00:30:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_October AND StopId = @S_MCV)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_October, @S_MCV, 3, '01:10:00');
END

IF @R_NewCairo IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_NewCairo AND StopId = @S_NewCairo)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_NewCairo, @S_NewCairo, 1, '00:00:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_NewCairo AND StopId = @S_NasrCity)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_NewCairo, @S_NasrCity, 2, '00:20:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_NewCairo AND StopId = @S_MCV)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_NewCairo, @S_MCV, 3, '00:45:00');
END

IF @R_ReturnNasr IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_ReturnNasr AND StopId = @S_MCV)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_ReturnNasr, @S_MCV, 1, '00:00:00');
    IF NOT EXISTS (SELECT 1 FROM RouteStops WHERE RouteId = @R_ReturnNasr AND StopId = @S_NasrCity)
        INSERT INTO RouteStops (RouteId, StopId, StopOrder, ScheduledTime)
        VALUES (@R_ReturnNasr, @S_NasrCity, 2, '00:35:00');
END

-- ── Extra buses ───────────────────────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM Buses WHERE PlateNumber = 'BUS-2024-01')
    INSERT INTO Buses (PlateNumber, Capacity, IsBackup, Status) VALUES ('BUS-2024-01', 45, 0, 0);

IF NOT EXISTS (SELECT 1 FROM Buses WHERE PlateNumber = 'BUS-2024-02')
    INSERT INTO Buses (PlateNumber, Capacity, IsBackup, Status) VALUES ('BUS-2024-02', 35, 0, 0);

IF NOT EXISTS (SELECT 1 FROM Buses WHERE PlateNumber = 'BUS-2024-03')
    INSERT INTO Buses (PlateNumber, Capacity, IsBackup, Status) VALUES ('BUS-2024-03', 50, 0, 0);

-- Backup bus
IF NOT EXISTS (SELECT 1 FROM Buses WHERE PlateNumber = 'BUS-BACKUP-01')
    INSERT INTO Buses (PlateNumber, Capacity, IsBackup, Status) VALUES ('BUS-BACKUP-01', 30, 1, 0);

-- Under maintenance
IF NOT EXISTS (SELECT 1 FROM Buses WHERE PlateNumber = 'BUS-MAINT-01')
    INSERT INTO Buses (PlateNumber, Capacity, IsBackup, Status) VALUES ('BUS-MAINT-01', 40, 0, 2);

DECLARE @B1 INT = (SELECT BusId FROM Buses WHERE PlateNumber = 'BUS-2024-01');
DECLARE @B2 INT = (SELECT BusId FROM Buses WHERE PlateNumber = 'BUS-2024-02');
DECLARE @B3 INT = (SELECT BusId FROM Buses WHERE PlateNumber = 'BUS-2024-03');
DECLARE @BD INT = (SELECT BusId FROM Buses WHERE PlateNumber = 'DEMO-001');
DECLARE @BD2 INT = (SELECT BusId FROM Buses WHERE PlateNumber = 'DEMO-002');

-- ── Extra drivers ─────────────────────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM Users WHERE EmployeeNumber = 'DRV-00002')
    INSERT INTO Users (EmployeeNumber, FullName, PasswordHash, RoleId, PhoneNumber, IsActive)
    VALUES ('DRV-00002', 'Khaled Ibrahim',  @PwdHash, 3, '+201012345678', 1);

IF NOT EXISTS (SELECT 1 FROM Users WHERE EmployeeNumber = 'DRV-00003')
    INSERT INTO Users (EmployeeNumber, FullName, PasswordHash, RoleId, PhoneNumber, IsActive)
    VALUES ('DRV-00003', 'Omar Farouk',     @PwdHash, 3, '+201023456789', 1);

IF NOT EXISTS (SELECT 1 FROM Users WHERE EmployeeNumber = 'DRV-00004')
    INSERT INTO Users (EmployeeNumber, FullName, PasswordHash, RoleId, PhoneNumber, IsActive)
    VALUES ('DRV-00004', 'Hassan Mahmoud',  @PwdHash, 3, '+201034567890', 1);

-- Inactive driver (on leave)
IF NOT EXISTS (SELECT 1 FROM Users WHERE EmployeeNumber = 'DRV-00005')
    INSERT INTO Users (EmployeeNumber, FullName, PasswordHash, RoleId, PhoneNumber, IsActive)
    VALUES ('DRV-00005', 'Tarek Saleh',     @PwdHash, 3, '+201045678901', 0);

DECLARE @D1  INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00001');
DECLARE @D2  INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00002');
DECLARE @D3  INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00003');
DECLARE @D4  INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'DRV-00004');

DECLARE @E1  INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'EMP-00001');
DECLARE @E2  INT = (SELECT UserId FROM Users WHERE EmployeeNumber = 'EMP-00002');

DECLARE @R1  INT = (SELECT RouteId FROM Routes WHERE RouteName = N'Nasr City - MCV'    AND DeletedAt IS NULL);
DECLARE @R2  INT = (SELECT RouteId FROM Routes WHERE RouteName = N'Heliopolis - MCV'   AND DeletedAt IS NULL);

-- ── Trips — 30 days history ───────────────────────────────────────────────────
-- Status: 0 Scheduled, 1 InProgress, 2 Completed, 3 Cancelled, 4 Stale
--
-- Batch: completed trips from the last 30 days (one per route per day, weekdays)

-- Day -28: Nasr City route, DRV-00001, on time
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R1 AND TripDate = CAST(DATEADD(DAY,-28,GETUTCDATE()) AS DATE) AND DriverId = @D1)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R1,@BD,@D1,CAST(DATEADD(DAY,-28,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-28,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-28,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-28,DATEADD(HOUR,8,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    2,@D1,@D1);

-- Day -27: Heliopolis route, DRV-00002, 8 min late
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R2 AND TripDate = CAST(DATEADD(DAY,-27,GETUTCDATE()) AS DATE) AND DriverId = @D2)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R2,@BD2,@D2,CAST(DATEADD(DAY,-27,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-27,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-27,DATEADD(MINUTE,8,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    DATEADD(DAY,-27,DATEADD(MINUTE,38,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D2,@D2);

-- Day -26: Maadi route, DRV-00003, on time
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_Maadi AND TripDate = CAST(DATEADD(DAY,-26,GETUTCDATE()) AS DATE) AND DriverId = @D3)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R_Maadi,@B1,@D3,CAST(DATEADD(DAY,-26,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-26,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-26,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-26,DATEADD(MINUTE,55,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D3,@D3);

-- Day -25: Dokki route, DRV-00004, 3 min early (early departure rule)
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_Dokki AND TripDate = CAST(DATEADD(DAY,-25,GETUTCDATE()) AS DATE) AND DriverId = @D4)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R_Dokki,@B2,@D4,CAST(DATEADD(DAY,-25,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-25,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-25,DATEADD(MINUTE,-3,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    DATEADD(DAY,-25,DATEADD(MINUTE,37,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D4,@D4);

-- Day -24: Cancelled trip
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R1 AND TripDate = CAST(DATEADD(DAY,-24,GETUTCDATE()) AS DATE) AND DriverId = @D1)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,Status)
VALUES(@R1,@BD,@D1,CAST(DATEADD(DAY,-24,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-24,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),3);

-- Day -23: Shubra route, DRV-00001, 15 min late
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_Shubra AND TripDate = CAST(DATEADD(DAY,-23,GETUTCDATE()) AS DATE) AND DriverId = @D1)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R_Shubra,@B3,@D1,CAST(DATEADD(DAY,-23,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-23,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-23,DATEADD(MINUTE,15,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    DATEADD(DAY,-23,DATEADD(MINUTE,45,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D1,@D1);

-- Day -22: October route, DRV-00002
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_October AND TripDate = CAST(DATEADD(DAY,-22,GETUTCDATE()) AS DATE) AND DriverId = @D2)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R_October,@B1,@D2,CAST(DATEADD(DAY,-22,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-22,DATEADD(HOUR,6,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-22,DATEADD(HOUR,6,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-22,DATEADD(MINUTE,75,DATEADD(HOUR,6,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D2,@D2);

-- Day -21: New Cairo route, DRV-00003
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_NewCairo AND TripDate = CAST(DATEADD(DAY,-21,GETUTCDATE()) AS DATE) AND DriverId = @D3)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R_NewCairo,@B2,@D3,CAST(DATEADD(DAY,-21,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-21,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-21,DATEADD(MINUTE,5,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    DATEADD(DAY,-21,DATEADD(MINUTE,50,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D3,@D3);

-- Day -20: Heliopolis, DRV-00004, cancelled
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R2 AND TripDate = CAST(DATEADD(DAY,-20,GETUTCDATE()) AS DATE) AND DriverId = @D4)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,Status)
VALUES(@R2,@BD2,@D4,CAST(DATEADD(DAY,-20,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-20,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),3);

-- Day -14: Nasr City, DRV-00001, on time
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R1 AND TripDate = CAST(DATEADD(DAY,-14,GETUTCDATE()) AS DATE) AND DriverId = @D1)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R1,@BD,@D1,CAST(DATEADD(DAY,-14,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-14,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-14,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-14,DATEADD(MINUTE,38,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D1,@D1);

-- Day -7: Maadi, DRV-00002, 20 min late (major delay)
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_Maadi AND TripDate = CAST(DATEADD(DAY,-7,GETUTCDATE()) AS DATE) AND DriverId = @D2)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R_Maadi,@B1,@D2,CAST(DATEADD(DAY,-7,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-7,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-7,DATEADD(MINUTE,20,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    DATEADD(DAY,-7,DATEADD(MINUTE,72,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D2,@D2);

-- Day -3: Return route (Outbound), DRV-00003
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_ReturnNasr AND TripDate = CAST(DATEADD(DAY,-3,GETUTCDATE()) AS DATE) AND DriverId = @D3)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R_ReturnNasr,@B3,@D3,CAST(DATEADD(DAY,-3,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-3,DATEADD(HOUR,16,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-3,DATEADD(HOUR,16,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-3,DATEADD(MINUTE,40,DATEADD(HOUR,16,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D3,@D3);

-- Day -1: Yesterday's completed trip for DRV-00001 (fresh data for testing)
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R1 AND TripDate = CAST(DATEADD(DAY,-1,GETUTCDATE()) AS DATE) AND DriverId = @D1)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,ActualEnd,Status,StartedBy,EndedBy)
VALUES(@R1,@BD,@D1,CAST(DATEADD(DAY,-1,GETUTCDATE()) AS DATE),
    DATEADD(DAY,-1,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),
    DATEADD(DAY,-1,DATEADD(MINUTE,2,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    DATEADD(DAY,-1,DATEADD(MINUTE,40,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
    2,@D1,@D1);

-- ── Today's trips ─────────────────────────────────────────────────────────────

-- Today Scheduled (future) — DRV-00002: Heliopolis at 08:00
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R2 AND TripDate = CAST(GETUTCDATE() AS DATE) AND DriverId = @D2)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,Status)
VALUES(@R2,@BD2,@D2,CAST(GETUTCDATE() AS DATE),
    DATEADD(HOUR,8,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)),0);

-- Today Scheduled (later) — DRV-00003: Maadi at 08:30
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_Maadi AND TripDate = CAST(GETUTCDATE() AS DATE) AND DriverId = @D3)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,Status)
VALUES(@R_Maadi,@B1,@D3,CAST(GETUTCDATE() AS DATE),
    DATEADD(MINUTE,30,DATEADD(HOUR,8,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),0);

-- Today InProgress — DRV-00001: Nasr City (started 20 min ago)
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R1 AND TripDate = CAST(GETUTCDATE() AS DATE) AND DriverId = @D1 AND Status = 1)
BEGIN
    INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,Status,StartedBy)
    VALUES(@R1,@BD,@D1,CAST(GETUTCDATE() AS DATE),
        DATEADD(MINUTE,-25,GETUTCDATE()),
        DATEADD(MINUTE,-20,GETUTCDATE()),
        1,@D1);

    -- Update bus status to OnTrip
    UPDATE Buses SET Status = 1 WHERE BusId = @BD;

    -- TripMonitoring row for InProgress trip
    DECLARE @ActiveTripId INT = SCOPE_IDENTITY();
    INSERT INTO TripMonitoring (TripId, LastLocationAt, HeartbeatStatus, CheckCount)
    VALUES (@ActiveTripId, DATEADD(MINUTE,-2,GETUTCDATE()), 0, 10);
END

-- Today Stale — DRV-00004: October route (signal lost 35 min ago)
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_October AND TripDate = CAST(GETUTCDATE() AS DATE) AND DriverId = @D4 AND Status IN (1,4))
BEGIN
    INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,ActualStart,Status,StartedBy)
    VALUES(@R_October,@B2,@D4,CAST(GETUTCDATE() AS DATE),
        DATEADD(HOUR,-2,GETUTCDATE()),
        DATEADD(MINUTE,-100,GETUTCDATE()),
        4,@D4); -- Stale

    UPDATE Buses SET Status = 1 WHERE BusId = @B2;

    DECLARE @StaleTripId INT = SCOPE_IDENTITY();
    INSERT INTO TripMonitoring (TripId, LastLocationAt, HeartbeatStatus, StaleSince, CheckCount)
    VALUES (@StaleTripId, DATEADD(MINUTE,-35,GETUTCDATE()), 1, DATEADD(MINUTE,-35,GETUTCDATE()), 45);
END

-- Tomorrow's scheduled trips (driver schedule screen)
IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R1 AND TripDate = CAST(DATEADD(DAY,1,GETUTCDATE()) AS DATE) AND DriverId = @D1)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,Status)
VALUES(@R1,@BD,@D1,CAST(DATEADD(DAY,1,GETUTCDATE()) AS DATE),
    DATEADD(DAY,1,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),0);

IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R2 AND TripDate = CAST(DATEADD(DAY,1,GETUTCDATE()) AS DATE) AND DriverId = @D2)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,Status)
VALUES(@R2,@BD2,@D2,CAST(DATEADD(DAY,1,GETUTCDATE()) AS DATE),
    DATEADD(DAY,1,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))),0);

IF NOT EXISTS (SELECT 1 FROM Trips WHERE RouteId = @R_Shubra AND TripDate = CAST(DATEADD(DAY,1,GETUTCDATE()) AS DATE) AND DriverId = @D3)
INSERT INTO Trips (RouteId,BusId,DriverId,TripDate,ScheduledStart,Status)
VALUES(@R_Shubra,@B3,@D3,CAST(DATEADD(DAY,1,GETUTCDATE()) AS DATE),
    DATEADD(DAY,1,DATEADD(MINUTE,30,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),0);

-- ── TripStopArrivals for a completed trip ─────────────────────────────────────
-- Attach arrivals to the Day -1 completed Nasr City trip
DECLARE @ArriveTripId INT = (
    SELECT TOP 1 TripId FROM Trips
    WHERE RouteId = @R1 AND DriverId = @D1 AND Status = 2
      AND TripDate = CAST(DATEADD(DAY,-1,GETUTCDATE()) AS DATE)
);

IF @ArriveTripId IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM TripStopArrivals WHERE TripId = @ArriveTripId AND StopId = @S_NasrCity)
BEGIN
    INSERT INTO TripStopArrivals (TripId, StopId, EnteredGeofenceAt, ArrivedAt, LeftAt, DelayMinutes)
    VALUES
    (@ArriveTripId, @S_NasrCity,
        DATEADD(DAY,-1,DATEADD(MINUTE,3,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
        DATEADD(DAY,-1,DATEADD(MINUTE,4,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
        DATEADD(DAY,-1,DATEADD(MINUTE,7,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
        2),
    (@ArriveTripId, @S_MCV,
        DATEADD(DAY,-1,DATEADD(MINUTE,39,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
        DATEADD(DAY,-1,DATEADD(MINUTE,40,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
        NULL,
        2);
END

-- ── Incidents ─────────────────────────────────────────────────────────────────
-- All 4 types, mix of severities, resolved + open

-- Resolved breakdown (Day -23, Shubra trip)
DECLARE @T_Shubra23 INT = (
    SELECT TOP 1 TripId FROM Trips
    WHERE RouteId = @R_Shubra AND DriverId = @D1 AND Status = 2
      AND TripDate = CAST(DATEADD(DAY,-23,GETUTCDATE()) AS DATE)
);
IF @T_Shubra23 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId = @T_Shubra23 AND IncidentType = 1)
    INSERT INTO Incidents (TripId, DriverId, IncidentType, Severity, Description,
                           Latitude, Longitude, IsResolved, ResolvedBy, ResolvedAt, ResolutionNotes)
    VALUES (@T_Shubra23, @D1, 1, 3,
        N'Engine warning light came on — checked oil, resolved.',
        30.05, 31.22,
        1, @AdminId,
        DATEADD(HOUR,2,DATEADD(DAY,-23,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2)))),
        N'Driver topped up oil. Bus cleared for service.');

-- Resolved accident, high severity (Day -7, Maadi trip)
DECLARE @T_Maadi7 INT = (
    SELECT TOP 1 TripId FROM Trips
    WHERE RouteId = @R_Maadi AND DriverId = @D2 AND Status = 2
      AND TripDate = CAST(DATEADD(DAY,-7,GETUTCDATE()) AS DATE)
);
IF @T_Maadi7 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId = @T_Maadi7 AND IncidentType = 2)
    INSERT INTO Incidents (TripId, DriverId, IncidentType, Severity, Description,
                           Latitude, Longitude, IsResolved, ResolvedBy, ResolvedAt, ResolutionNotes)
    VALUES (@T_Maadi7, @D2, 2, 4,
        N'Minor collision at intersection. Police report filed. No injuries.',
        29.96, 31.25,
        1, @AdminId,
        DATEADD(HOUR,3,DATEADD(DAY,-7,DATEADD(MINUTE,20,DATEADD(HOUR,7,CAST(CAST(GETUTCDATE() AS DATE) AS DATETIME2))))),
        N'Backup bus BUS-BACKUP-01 dispatched. Police report number: CAI-2026-8814.');

-- Open traffic incident (yesterday's trip)
DECLARE @T_Yesterday INT = (
    SELECT TOP 1 TripId FROM Trips
    WHERE RouteId = @R1 AND DriverId = @D1 AND Status = 2
      AND TripDate = CAST(DATEADD(DAY,-1,GETUTCDATE()) AS DATE)
);
IF @T_Yesterday IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId = @T_Yesterday AND IncidentType = 3)
    INSERT INTO Incidents (TripId, DriverId, IncidentType, Severity, Description, IsResolved)
    VALUES (@T_Yesterday, @D1, 3, 2,
        N'Heavy congestion on Ring Road — delayed 18 minutes.',
        0);

-- Open critical incident on today's InProgress trip
DECLARE @T_InProgress INT = (
    SELECT TOP 1 TripId FROM Trips WHERE RouteId = @R1 AND DriverId = @D1 AND Status = 1
);
IF @T_InProgress IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId = @T_InProgress)
    INSERT INTO Incidents (TripId, DriverId, IncidentType, Severity, Description,
                           Latitude, Longitude, IsResolved)
    VALUES (@T_InProgress, @D1, 1, 4,
        N'Front-right tyre flat. Pulled over safely. Requesting backup.',
        30.05, 31.34, 0);

-- Open "Other" incident on October stale trip
DECLARE @T_Stale INT = (
    SELECT TOP 1 TripId FROM Trips WHERE RouteId = @R_October AND DriverId = @D4 AND Status = 4
);
IF @T_Stale IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Incidents WHERE TripId = @T_Stale)
    INSERT INTO Incidents (TripId, DriverId, IncidentType, Severity, Description, IsResolved)
    VALUES (@T_Stale, @D4, 4, 1,
        N'Passenger felt unwell at stop 2. Ambulance called, minor issue.',
        0);

-- ── Attendance for yesterday's trip ──────────────────────────────────────────
IF @T_Yesterday IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM TripAttendance WHERE TripId = @T_Yesterday AND UserId = @E1)
        INSERT INTO TripAttendance (TripId, UserId, Status) VALUES (@T_Yesterday, @E1, 1); -- Present
    IF NOT EXISTS (SELECT 1 FROM TripAttendance WHERE TripId = @T_Yesterday AND UserId = @E2)
        INSERT INTO TripAttendance (TripId, UserId, Status) VALUES (@T_Yesterday, @E2, 3); -- NotifiedAbsence
END

-- ── Ratings on completed trips ────────────────────────────────────────────────
-- EMP-00001 rates yesterday's trip (Nasr City route)
IF @T_Yesterday IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM TripRatings WHERE TripId = @T_Yesterday AND UserId = @E1)
    INSERT INTO TripRatings (TripId, UserId, TripRating, DriverRating, Comment)
    VALUES (@T_Yesterday, @E1, 4, 5, N'Driver was professional and the bus was clean.');

-- Day -14 trip rating
DECLARE @T_D14 INT = (
    SELECT TOP 1 TripId FROM Trips
    WHERE RouteId = @R1 AND DriverId = @D1 AND Status = 2
      AND TripDate = CAST(DATEADD(DAY,-14,GETUTCDATE()) AS DATE)
);
IF @T_D14 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM TripRatings WHERE TripId = @T_D14 AND UserId = @E1)
    INSERT INTO TripRatings (TripId, UserId, TripRating, DriverRating, Comment)
    VALUES (@T_D14, @E1, 5, 5, N'Perfect on time!');

-- ── Audit logs ────────────────────────────────────────────────────────────────
INSERT INTO AuditLogs (UserId, Action, Entity, EntityId, NewValues, IpAddress)
SELECT @D1, 'TripStarted', 'Trip', CAST(TripId AS NVARCHAR(50)),
       (SELECT TripId, ActualStart, RouteId FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
       '10.0.0.101'
FROM Trips
WHERE DriverId = @D1 AND Status = 2 AND ActualStart IS NOT NULL;

INSERT INTO AuditLogs (UserId, Action, Entity, EntityId, NewValues, IpAddress)
SELECT @D2, 'TripStarted', 'Trip', CAST(TripId AS NVARCHAR(50)),
       (SELECT TripId, ActualStart FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
       '10.0.0.102'
FROM Trips
WHERE DriverId = @D2 AND Status = 2 AND ActualStart IS NOT NULL;

COMMIT;
PRINT 'Driver seed complete.';
PRINT '  Drivers: DRV-00001..DRV-00004 (password: Demo@1234)';
PRINT '  DRV-00005 is inactive (on leave) — login will return ACCOUNT_DEACTIVATED';
PRINT '  DRV-00001 has 1 InProgress trip today for active-trip testing';
PRINT '  DRV-00004 has 1 Stale trip today for signal-lost testing';
