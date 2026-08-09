using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace McvBus.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AuditAndSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SystemSettings",
                columns: table => new
                {
                    SettingKey = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    SettingValue = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SystemSettings", x => x.SettingKey);
                    table.ForeignKey(
                        name: "FK_SystemSettings_Users_UpdatedBy",
                        column: x => x.UpdatedBy,
                        principalTable: "Users",
                        principalColumn: "UserId");
                });

            migrationBuilder.InsertData(
                table: "SystemSettings",
                columns: new[] { "SettingKey", "SettingValue", "UpdatedBy" },
                values: new object[,]
                {
                    { "AbandonTripMinutes", "30", null },
                    { "AccessTokenMinutes", "5", null },
                    { "DefaultGeofenceRadius", "500", null },
                    { "DelayAlertThresholdMinutes", "10", null },
                    { "EtaCacheSeconds", "30", null },
                    { "EtaMinSampleCount", "10", null },
                    { "LocationIntervalSeconds", "12", null },
                    { "RatingWindowHours", "48", null },
                    { "StaleTripMinutes", "10", null }
                });

            migrationBuilder.CreateIndex(
                name: "IX_SystemSettings_UpdatedBy",
                table: "SystemSettings",
                column: "UpdatedBy");

            migrationBuilder.Sql(@"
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
         THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END AS IsOnTime,
    t.Status
FROM Trips t
JOIN Routes r ON r.RouteId = t.RouteId
JOIN Users  u ON u.UserId  = t.DriverId
WHERE t.Status = 2 AND t.ActualStart IS NOT NULL;");

            // vw_ActiveTrips references TripMonitoring (Phase 13); created there.
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP VIEW IF EXISTS vw_TripPunctuality;");
            migrationBuilder.DropTable(
                name: "SystemSettings");
        }
    }
}
