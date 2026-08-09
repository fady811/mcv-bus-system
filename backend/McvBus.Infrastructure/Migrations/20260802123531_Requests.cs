using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace McvBus.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Requests : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Requests",
                columns: table => new
                {
                    RequestId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    RequestType = table.Column<byte>(type: "tinyint", nullable: false),
                    TargetDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    Status = table.Column<byte>(type: "tinyint", nullable: false, defaultValue: (byte)0),
                    ReviewedBy = table.Column<int>(type: "int", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    AdminNote = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Requests", x => x.RequestId);
                    table.CheckConstraint("CHK_Requests_RejectionNote", "Status <> 2 OR AdminNote IS NOT NULL");
                    table.CheckConstraint("CHK_Requests_ReviewPaired", "(Status = 0 AND ReviewedBy IS NULL AND ReviewedAt IS NULL) OR (Status = 3) OR (Status IN (1,2) AND ReviewedBy IS NOT NULL AND ReviewedAt IS NOT NULL)");
                    table.CheckConstraint("CHK_Requests_Status", "Status IN (0,1,2,3)");
                    table.CheckConstraint("CHK_Requests_Type", "RequestType IN (1,2,3,4)");
                    table.ForeignKey(
                        name: "FK_Requests_Reviewer",
                        column: x => x.ReviewedBy,
                        principalTable: "Users",
                        principalColumn: "UserId");
                    table.ForeignKey(
                        name: "FK_Requests_User",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TripAttendance",
                columns: table => new
                {
                    TripId = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<byte>(type: "tinyint", nullable: false, defaultValue: (byte)0),
                    MarkedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    MarkedBy = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TripAttendance", x => new { x.TripId, x.UserId });
                    table.CheckConstraint("CHK_TripAttendance_Status", "Status IN (0,1,2,3)");
                    table.ForeignKey(
                        name: "FK_TripAttendance_Trip",
                        column: x => x.TripId,
                        principalTable: "Trips",
                        principalColumn: "TripId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_TripAttendance_User",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "UserId");
                });

            migrationBuilder.CreateTable(
                name: "AbsenceRequests",
                columns: table => new
                {
                    RequestId = table.Column<int>(type: "int", nullable: false),
                    TripId = table.Column<int>(type: "int", nullable: true),
                    AbsenceReason = table.Column<byte>(type: "tinyint", nullable: false, defaultValue: (byte)3)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AbsenceRequests", x => x.RequestId);
                    table.CheckConstraint("CHK_AbsenceRequests_Reason", "AbsenceReason IN (1,2,3)");
                    table.ForeignKey(
                        name: "FK_AbsenceRequests_Requests_RequestId",
                        column: x => x.RequestId,
                        principalTable: "Requests",
                        principalColumn: "RequestId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AbsenceRequests_Trip",
                        column: x => x.TripId,
                        principalTable: "Trips",
                        principalColumn: "TripId");
                });

            migrationBuilder.CreateTable(
                name: "LateArrivalRequests",
                columns: table => new
                {
                    RequestId = table.Column<int>(type: "int", nullable: false),
                    ExpectedArrivalTime = table.Column<TimeOnly>(type: "time", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LateArrivalRequests", x => x.RequestId);
                    table.ForeignKey(
                        name: "FK_LateArrivalRequests_Requests_RequestId",
                        column: x => x.RequestId,
                        principalTable: "Requests",
                        principalColumn: "RequestId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "RouteChangeRequests",
                columns: table => new
                {
                    RequestId = table.Column<int>(type: "int", nullable: false),
                    RequestedRouteId = table.Column<int>(type: "int", nullable: false),
                    RequestedStopId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RouteChangeRequests", x => x.RequestId);
                    table.ForeignKey(
                        name: "FK_RouteChangeRequests_Requests_RequestId",
                        column: x => x.RequestId,
                        principalTable: "Requests",
                        principalColumn: "RequestId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_RouteChangeRequests_Route",
                        column: x => x.RequestedRouteId,
                        principalTable: "Routes",
                        principalColumn: "RouteId");
                    table.ForeignKey(
                        name: "FK_RouteChangeRequests_Stop",
                        column: x => x.RequestedStopId,
                        principalTable: "Stops",
                        principalColumn: "StopId");
                });

            migrationBuilder.CreateTable(
                name: "StopChangeRequests",
                columns: table => new
                {
                    RequestId = table.Column<int>(type: "int", nullable: false),
                    RequestedStopId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StopChangeRequests", x => x.RequestId);
                    table.ForeignKey(
                        name: "FK_StopChangeRequests_Requests_RequestId",
                        column: x => x.RequestId,
                        principalTable: "Requests",
                        principalColumn: "RequestId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_StopChangeRequests_Stop",
                        column: x => x.RequestedStopId,
                        principalTable: "Stops",
                        principalColumn: "StopId");
                });

            migrationBuilder.CreateIndex(
                name: "IX_AbsenceRequests_TripId",
                table: "AbsenceRequests",
                column: "TripId");

            migrationBuilder.CreateIndex(
                name: "IX_Requests_Pending",
                table: "Requests",
                columns: new[] { "Status", "CreatedAt" },
                filter: "Status = 0");

            migrationBuilder.CreateIndex(
                name: "IX_Requests_ReviewedBy",
                table: "Requests",
                column: "ReviewedBy");

            migrationBuilder.CreateIndex(
                name: "IX_Requests_User_Date",
                table: "Requests",
                columns: new[] { "UserId", "TargetDate" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "IX_RouteChangeRequests_RequestedRouteId",
                table: "RouteChangeRequests",
                column: "RequestedRouteId");

            migrationBuilder.CreateIndex(
                name: "IX_RouteChangeRequests_RequestedStopId",
                table: "RouteChangeRequests",
                column: "RequestedStopId");

            migrationBuilder.CreateIndex(
                name: "IX_StopChangeRequests_RequestedStopId",
                table: "StopChangeRequests",
                column: "RequestedStopId");

            migrationBuilder.CreateIndex(
                name: "IX_TripAttendance_UserId",
                table: "TripAttendance",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AbsenceRequests");

            migrationBuilder.DropTable(
                name: "LateArrivalRequests");

            migrationBuilder.DropTable(
                name: "RouteChangeRequests");

            migrationBuilder.DropTable(
                name: "StopChangeRequests");

            migrationBuilder.DropTable(
                name: "TripAttendance");

            migrationBuilder.DropTable(
                name: "Requests");
        }
    }
}
