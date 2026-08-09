using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace McvBus.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RatingsAttendance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "PK_TripAttendance",
                table: "TripAttendance");

            migrationBuilder.DropColumn(
                name: "MarkedAt",
                table: "TripAttendance");

            migrationBuilder.DropColumn(
                name: "MarkedBy",
                table: "TripAttendance");

            migrationBuilder.AddColumn<int>(
                name: "Id",
                table: "TripAttendance",
                type: "int",
                nullable: false,
                defaultValue: 0)
                .Annotation("SqlServer:Identity", "1, 1");

            migrationBuilder.AddPrimaryKey(
                name: "PK_TripAttendance",
                table: "TripAttendance",
                column: "Id");

            migrationBuilder.CreateTable(
                name: "TripRatings",
                columns: table => new
                {
                    RatingId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TripId = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    TripRating = table.Column<byte>(type: "tinyint", nullable: false),
                    DriverRating = table.Column<byte>(type: "tinyint", nullable: false),
                    Comment = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TripRatings", x => x.RatingId);
                    table.CheckConstraint("CHK_TripRatings_Driver", "DriverRating BETWEEN 1 AND 5");
                    table.CheckConstraint("CHK_TripRatings_Trip", "TripRating BETWEEN 1 AND 5");
                    table.ForeignKey(
                        name: "FK_TripRatings_Trip",
                        column: x => x.TripId,
                        principalTable: "Trips",
                        principalColumn: "TripId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_TripRatings_User",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "UserId");
                });

            migrationBuilder.CreateIndex(
                name: "UQ_TripAttendance",
                table: "TripAttendance",
                columns: new[] { "TripId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TripRatings_UserId",
                table: "TripRatings",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "UQ_TripRatings",
                table: "TripRatings",
                columns: new[] { "TripId", "UserId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TripRatings");

            migrationBuilder.DropPrimaryKey(
                name: "PK_TripAttendance",
                table: "TripAttendance");

            migrationBuilder.DropIndex(
                name: "UQ_TripAttendance",
                table: "TripAttendance");

            migrationBuilder.DropColumn(
                name: "Id",
                table: "TripAttendance");

            migrationBuilder.AddColumn<DateTime>(
                name: "MarkedAt",
                table: "TripAttendance",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "MarkedBy",
                table: "TripAttendance",
                type: "int",
                nullable: true);

            migrationBuilder.AddPrimaryKey(
                name: "PK_TripAttendance",
                table: "TripAttendance",
                columns: new[] { "TripId", "UserId" });
        }
    }
}
