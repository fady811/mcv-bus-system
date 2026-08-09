using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace McvBus.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class BackgroundJobs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SegmentTravelStats",
                columns: table => new
                {
                    FromStopId = table.Column<int>(type: "int", nullable: false),
                    ToStopId = table.Column<int>(type: "int", nullable: false),
                    DayOfWeek = table.Column<byte>(type: "tinyint", nullable: false),
                    HourSlot = table.Column<byte>(type: "tinyint", nullable: false),
                    AvgMinutes = table.Column<decimal>(type: "decimal(6,2)", nullable: false),
                    P85Minutes = table.Column<decimal>(type: "decimal(6,2)", nullable: true),
                    SampleCount = table.Column<int>(type: "int", nullable: false, defaultValue: 0),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SegmentTravelStats", x => new { x.FromStopId, x.ToStopId, x.DayOfWeek, x.HourSlot });
                    table.CheckConstraint("CHK_SegmentTravelStats_Day", "DayOfWeek BETWEEN 0 AND 6");
                    table.CheckConstraint("CHK_SegmentTravelStats_Distinct", "FromStopId <> ToStopId");
                    table.CheckConstraint("CHK_SegmentTravelStats_Hour", "HourSlot BETWEEN 0 AND 23");
                    table.ForeignKey(
                        name: "FK_SegmentTravelStats_Stops_FromStopId",
                        column: x => x.FromStopId,
                        principalTable: "Stops",
                        principalColumn: "StopId");
                    table.ForeignKey(
                        name: "FK_SegmentTravelStats_Stops_ToStopId",
                        column: x => x.ToStopId,
                        principalTable: "Stops",
                        principalColumn: "StopId");
                });

            migrationBuilder.CreateTable(
                name: "TripMonitoring",
                columns: table => new
                {
                    TripId = table.Column<int>(type: "int", nullable: false),
                    LastLocationAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    HeartbeatStatus = table.Column<byte>(type: "tinyint", nullable: false, defaultValue: (byte)0),
                    StaleSince = table.Column<DateTime>(type: "datetime2", nullable: true),
                    AdminNotifiedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CheckCount = table.Column<int>(type: "int", nullable: false, defaultValue: 0)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TripMonitoring", x => x.TripId);
                    table.CheckConstraint("CHK_TripMonitoring_Status", "HeartbeatStatus IN (0, 1, 2)");
                    table.ForeignKey(
                        name: "FK_TripMonitoring_Trips_TripId",
                        column: x => x.TripId,
                        principalTable: "Trips",
                        principalColumn: "TripId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SegmentTravelStats_ToStopId",
                table: "SegmentTravelStats",
                column: "ToStopId");

            migrationBuilder.CreateIndex(
                name: "IX_TripMonitoring_Status",
                table: "TripMonitoring",
                columns: new[] { "HeartbeatStatus", "LastLocationAt" });

            // vw_ActiveTrips — deferred from Phase 12; TripMonitoring now exists.
            migrationBuilder.Sql(@"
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
WHERE t.Status IN (0, 1);");

            // Stored procedures for stuck-trip detection and data archival.
            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE sp_DetectStuckTrips
    @StaleAfterMinutes   INT = 10,
    @AbandonAfterMinutes INT = 30
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Now DATETIME2 = SYSUTCDATETIME();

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

    UPDATE m
    SET HeartbeatStatus = 1,
        StaleSince      = COALESCE(m.StaleSince, @Now)
    FROM TripMonitoring m
    JOIN Trips t ON t.TripId = m.TripId
    WHERE t.Status = 1
      AND m.HeartbeatStatus = 0
      AND DATEDIFF(MINUTE, COALESCE(m.LastLocationAt, t.ActualStart), @Now) >= @StaleAfterMinutes;

    UPDATE m
    SET HeartbeatStatus = 0, StaleSince = NULL, AdminNotifiedAt = NULL
    FROM TripMonitoring m
    WHERE m.HeartbeatStatus = 1
      AND DATEDIFF(MINUTE, m.LastLocationAt, @Now) < @StaleAfterMinutes;

    BEGIN TRANSACTION;

        UPDATE t
        SET Status    = 2,
            ActualEnd = COALESCE(m.LastLocationAt, @Now),
            EndedBy   = NULL
        FROM Trips t
        JOIN TripMonitoring m ON m.TripId = t.TripId
        WHERE t.Status = 1
          AND DATEDIFF(MINUTE, COALESCE(m.LastLocationAt, t.ActualStart), @Now) >= @AbandonAfterMinutes;

        UPDATE m SET HeartbeatStatus = 2
        FROM TripMonitoring m
        JOIN Trips t ON t.TripId = m.TripId
        WHERE t.Status = 2 AND m.HeartbeatStatus = 1;

        UPDATE b SET Status = 0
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
END;");

            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE sp_ArchiveTripLocations
    @RetentionDays INT = 90,
    @BatchSize     INT = 5000
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Cutoff DATETIME2 = DATEADD(DAY, -@RetentionDays, SYSUTCDATETIME());
    DECLARE @Moved INT = 1;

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
            WHERE LocationId IN (SELECT LocationId FROM TripLocationsHistory
                                 WHERE RecordedAt < @Cutoff);
        COMMIT TRANSACTION;
    END
END;");

            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE sp_PurgeExpiredData
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM RefreshTokens
    WHERE ExpiresAt < DATEADD(DAY, -30, SYSUTCDATETIME());

    DELETE FROM Notifications
    WHERE CreatedAt < DATEADD(DAY, -180, SYSUTCDATETIME()) AND IsRead = 1;

    DELETE FROM AuditLogs
    WHERE CreatedAt < DATEADD(YEAR, -2, SYSUTCDATETIME());
END;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP VIEW IF EXISTS vw_ActiveTrips;");
            migrationBuilder.Sql("DROP PROCEDURE IF EXISTS sp_DetectStuckTrips;");
            migrationBuilder.Sql("DROP PROCEDURE IF EXISTS sp_ArchiveTripLocations;");
            migrationBuilder.Sql("DROP PROCEDURE IF EXISTS sp_PurgeExpiredData;");

            migrationBuilder.DropTable(name: "SegmentTravelStats");
            migrationBuilder.DropTable(name: "TripMonitoring");
        }
    }
}
