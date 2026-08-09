using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace McvBus.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Trips : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Trips",
                columns: table => new
                {
                    TripId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    RouteId = table.Column<int>(type: "int", nullable: false),
                    BusId = table.Column<int>(type: "int", nullable: false),
                    DriverId = table.Column<int>(type: "int", nullable: false),
                    TripDate = table.Column<DateOnly>(type: "date", nullable: false),
                    ScheduledStart = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ActualStart = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ActualEnd = table.Column<DateTime>(type: "datetime2", nullable: true),
                    Status = table.Column<byte>(type: "tinyint", nullable: false, defaultValue: (byte)0),
                    StartedBy = table.Column<int>(type: "int", nullable: true),
                    EndedBy = table.Column<int>(type: "int", nullable: true),
                    ReplacedTripId = table.Column<int>(type: "int", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Trips", x => x.TripId);
                    table.CheckConstraint("CHK_Trips_EndAfterStart", "ActualEnd IS NULL OR ActualStart IS NULL OR ActualEnd >= ActualStart");
                    table.CheckConstraint("CHK_Trips_EndRequiresStart", "ActualEnd IS NULL OR ActualStart IS NOT NULL");
                    table.CheckConstraint("CHK_Trips_NoSelfReplace", "ReplacedTripId IS NULL OR ReplacedTripId <> TripId");
                    table.CheckConstraint("CHK_Trips_Status", "Status IN (0,1,2,3,4)");
                    table.CheckConstraint("CHK_Trips_StatusConsistency", "(Status IN (0,3)) OR ActualStart IS NOT NULL");
                    table.ForeignKey(
                        name: "FK_Trips_Bus",
                        column: x => x.BusId,
                        principalTable: "Buses",
                        principalColumn: "BusId");
                    table.ForeignKey(
                        name: "FK_Trips_Driver",
                        column: x => x.DriverId,
                        principalTable: "Users",
                        principalColumn: "UserId");
                    table.ForeignKey(
                        name: "FK_Trips_EndedBy",
                        column: x => x.EndedBy,
                        principalTable: "Users",
                        principalColumn: "UserId");
                    table.ForeignKey(
                        name: "FK_Trips_Replaced",
                        column: x => x.ReplacedTripId,
                        principalTable: "Trips",
                        principalColumn: "TripId");
                    table.ForeignKey(
                        name: "FK_Trips_Route",
                        column: x => x.RouteId,
                        principalTable: "Routes",
                        principalColumn: "RouteId");
                    table.ForeignKey(
                        name: "FK_Trips_StartedBy",
                        column: x => x.StartedBy,
                        principalTable: "Users",
                        principalColumn: "UserId");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Trips_Active",
                table: "Trips",
                columns: new[] { "Status", "ScheduledStart" },
                filter: "Status IN (0, 1, 4)")
                .Annotation("SqlServer:Include", new[] { "RouteId", "BusId", "DriverId", "ActualStart" });

            migrationBuilder.CreateIndex(
                name: "IX_Trips_Bus_Date",
                table: "Trips",
                columns: new[] { "BusId", "TripDate" });

            migrationBuilder.CreateIndex(
                name: "IX_Trips_Date_Status",
                table: "Trips",
                columns: new[] { "TripDate", "Status" })
                .Annotation("SqlServer:Include", new[] { "RouteId", "DriverId", "ScheduledStart", "ActualStart", "ActualEnd" });

            migrationBuilder.CreateIndex(
                name: "IX_Trips_Driver_Date",
                table: "Trips",
                columns: new[] { "DriverId", "TripDate" });

            migrationBuilder.CreateIndex(
                name: "IX_Trips_EndedBy",
                table: "Trips",
                column: "EndedBy");

            migrationBuilder.CreateIndex(
                name: "IX_Trips_ReplacedTripId",
                table: "Trips",
                column: "ReplacedTripId");

            migrationBuilder.CreateIndex(
                name: "IX_Trips_Route_Date",
                table: "Trips",
                columns: new[] { "RouteId", "TripDate" });

            migrationBuilder.CreateIndex(
                name: "IX_Trips_StartedBy",
                table: "Trips",
                column: "StartedBy");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Trips");
        }
    }
}
