using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace McvBus.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class LocationStream : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "TripLocations",
                columns: table => new
                {
                    LocationId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TripId = table.Column<int>(type: "int", nullable: false),
                    ClientPointId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    Latitude = table.Column<decimal>(type: "decimal(10,7)", precision: 10, scale: 7, nullable: false),
                    Longitude = table.Column<decimal>(type: "decimal(10,7)", precision: 10, scale: 7, nullable: false),
                    Speed = table.Column<decimal>(type: "decimal(5,2)", precision: 5, scale: 2, nullable: true),
                    Heading = table.Column<decimal>(type: "decimal(5,2)", precision: 5, scale: 2, nullable: true),
                    AccuracyMeters = table.Column<decimal>(type: "decimal(6,2)", precision: 6, scale: 2, nullable: true),
                    BatteryLevel = table.Column<byte>(type: "tinyint", nullable: true),
                    RecordedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ReceivedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    IsSynced = table.Column<bool>(type: "bit", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TripLocations", x => x.LocationId);
                    table.CheckConstraint("CHK_TripLocations_Battery", "BatteryLevel IS NULL OR BatteryLevel BETWEEN 0 AND 100");
                    table.CheckConstraint("CHK_TripLocations_Heading", "Heading IS NULL OR Heading BETWEEN 0 AND 360");
                    table.CheckConstraint("CHK_TripLocations_Latitude", "Latitude BETWEEN -90 AND 90");
                    table.CheckConstraint("CHK_TripLocations_Longitude", "Longitude BETWEEN -180 AND 180");
                    table.CheckConstraint("CHK_TripLocations_Speed", "Speed IS NULL OR Speed BETWEEN 0 AND 200");
                    table.ForeignKey(
                        name: "FK_TripLocations_Trip",
                        column: x => x.TripId,
                        principalTable: "Trips",
                        principalColumn: "TripId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TripLocationsHistory",
                columns: table => new
                {
                    LocationId = table.Column<long>(type: "bigint", nullable: false),
                    TripId = table.Column<int>(type: "int", nullable: false),
                    Latitude = table.Column<decimal>(type: "decimal(10,7)", precision: 10, scale: 7, nullable: false),
                    Longitude = table.Column<decimal>(type: "decimal(10,7)", precision: 10, scale: 7, nullable: false),
                    Speed = table.Column<decimal>(type: "decimal(5,2)", precision: 5, scale: 2, nullable: true),
                    RecordedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TripLocationsHistory", x => x.LocationId);
                });

            migrationBuilder.CreateIndex(
                name: "IX_TripLocations_Trip_Recorded",
                table: "TripLocations",
                columns: new[] { "TripId", "RecordedAt" },
                descending: new[] { false, true })
                .Annotation("SqlServer:Include", new[] { "Latitude", "Longitude", "Speed", "Heading", "AccuracyMeters" });

            migrationBuilder.CreateIndex(
                name: "IX_TripLocations_Unsynced",
                table: "TripLocations",
                column: "TripId",
                filter: "IsSynced = 0");

            migrationBuilder.CreateIndex(
                name: "UQ_TripLocations_ClientPoint",
                table: "TripLocations",
                columns: new[] { "TripId", "ClientPointId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TripLocations");

            migrationBuilder.DropTable(
                name: "TripLocationsHistory");
        }
    }
}
