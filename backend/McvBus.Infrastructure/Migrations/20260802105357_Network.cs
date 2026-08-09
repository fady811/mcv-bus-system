using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace McvBus.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Network : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Buses",
                columns: table => new
                {
                    BusId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PlateNumber = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Capacity = table.Column<int>(type: "int", nullable: false),
                    IsBackup = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    Status = table.Column<byte>(type: "tinyint", nullable: false, defaultValue: (byte)0),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedBy = table.Column<int>(type: "int", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Buses", x => x.BusId);
                    table.CheckConstraint("CHK_Buses_Capacity", "Capacity BETWEEN 1 AND 120");
                    table.CheckConstraint("CHK_Buses_Status", "Status IN (0,1,2,3)");
                    table.ForeignKey(
                        name: "FK_Buses_Users_DeletedBy",
                        column: x => x.DeletedBy,
                        principalTable: "Users",
                        principalColumn: "UserId");
                });

            migrationBuilder.CreateTable(
                name: "Routes",
                columns: table => new
                {
                    RouteId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    RouteName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Direction = table.Column<byte>(type: "tinyint", nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedBy = table.Column<int>(type: "int", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Routes", x => x.RouteId);
                    table.CheckConstraint("CHK_Routes_Direction", "Direction IN (1,2)");
                    table.ForeignKey(
                        name: "FK_Routes_Users_DeletedBy",
                        column: x => x.DeletedBy,
                        principalTable: "Users",
                        principalColumn: "UserId");
                });

            migrationBuilder.CreateTable(
                name: "Stops",
                columns: table => new
                {
                    StopId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    StopName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Latitude = table.Column<decimal>(type: "decimal(10,7)", precision: 10, scale: 7, nullable: false),
                    Longitude = table.Column<decimal>(type: "decimal(10,7)", precision: 10, scale: 7, nullable: false),
                    GeofenceRadius = table.Column<int>(type: "int", nullable: false, defaultValue: 500),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedBy = table.Column<int>(type: "int", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Stops", x => x.StopId);
                    table.CheckConstraint("CHK_Stops_Latitude", "Latitude  BETWEEN -90  AND 90");
                    table.CheckConstraint("CHK_Stops_Longitude", "Longitude BETWEEN -180 AND 180");
                    table.CheckConstraint("CHK_Stops_Radius", "GeofenceRadius BETWEEN 100 AND 2000");
                    table.ForeignKey(
                        name: "FK_Stops_Users_DeletedBy",
                        column: x => x.DeletedBy,
                        principalTable: "Users",
                        principalColumn: "UserId");
                });

            migrationBuilder.CreateTable(
                name: "RouteStops",
                columns: table => new
                {
                    RouteStopId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    RouteId = table.Column<int>(type: "int", nullable: false),
                    StopId = table.Column<int>(type: "int", nullable: false),
                    StopOrder = table.Column<int>(type: "int", nullable: false),
                    ScheduledTime = table.Column<TimeSpan>(type: "time", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RouteStops", x => x.RouteStopId);
                    table.CheckConstraint("CHK_RouteStops_Order", "StopOrder >= 1");
                    table.ForeignKey(
                        name: "FK_RouteStops_Routes_RouteId",
                        column: x => x.RouteId,
                        principalTable: "Routes",
                        principalColumn: "RouteId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_RouteStops_Stops_StopId",
                        column: x => x.StopId,
                        principalTable: "Stops",
                        principalColumn: "StopId");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Users_DefaultStopId",
                table: "Users",
                column: "DefaultStopId");

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeRoutes_StopId",
                table: "EmployeeRoutes",
                column: "StopId");

            migrationBuilder.CreateIndex(
                name: "IX_Buses_DeletedBy",
                table: "Buses",
                column: "DeletedBy");

            migrationBuilder.CreateIndex(
                name: "UQ_Buses_Plate_Active",
                table: "Buses",
                column: "PlateNumber",
                unique: true,
                filter: "DeletedAt IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Routes_DeletedBy",
                table: "Routes",
                column: "DeletedBy");

            migrationBuilder.CreateIndex(
                name: "UQ_Routes_Name_Active",
                table: "Routes",
                columns: new[] { "RouteName", "Direction" },
                unique: true,
                filter: "DeletedAt IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_RouteStops_StopId",
                table: "RouteStops",
                column: "StopId");

            migrationBuilder.CreateIndex(
                name: "UQ_RouteStops_Route_Order",
                table: "RouteStops",
                columns: new[] { "RouteId", "StopOrder" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UQ_RouteStops_Route_Stop",
                table: "RouteStops",
                columns: new[] { "RouteId", "StopId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Stops_DeletedBy",
                table: "Stops",
                column: "DeletedBy");

            migrationBuilder.AddForeignKey(
                name: "FK_EmployeeRoutes_Routes_RouteId",
                table: "EmployeeRoutes",
                column: "RouteId",
                principalTable: "Routes",
                principalColumn: "RouteId");

            migrationBuilder.AddForeignKey(
                name: "FK_EmployeeRoutes_Stops_StopId",
                table: "EmployeeRoutes",
                column: "StopId",
                principalTable: "Stops",
                principalColumn: "StopId");

            migrationBuilder.AddForeignKey(
                name: "FK_Users_DefaultStop",
                table: "Users",
                column: "DefaultStopId",
                principalTable: "Stops",
                principalColumn: "StopId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_EmployeeRoutes_Routes_RouteId",
                table: "EmployeeRoutes");

            migrationBuilder.DropForeignKey(
                name: "FK_EmployeeRoutes_Stops_StopId",
                table: "EmployeeRoutes");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_DefaultStop",
                table: "Users");

            migrationBuilder.DropTable(
                name: "Buses");

            migrationBuilder.DropTable(
                name: "RouteStops");

            migrationBuilder.DropTable(
                name: "Routes");

            migrationBuilder.DropTable(
                name: "Stops");

            migrationBuilder.DropIndex(
                name: "IX_Users_DefaultStopId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_EmployeeRoutes_StopId",
                table: "EmployeeRoutes");
        }
    }
}
