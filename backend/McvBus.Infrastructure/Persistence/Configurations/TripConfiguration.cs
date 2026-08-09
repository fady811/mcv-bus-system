using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class TripConfiguration : IEntityTypeConfiguration<Trip>
{
    public void Configure(EntityTypeBuilder<Trip> builder)
    {
        builder.ToTable("Trips");
        builder.HasKey(t => t.TripId);

        builder.Property(t => t.Status)
            .HasConversion<byte>()
            .HasDefaultValue(TripStatus.Scheduled);

        builder.Property(t => t.TripDate)
            .HasColumnType("date");

        builder.Property(t => t.ScheduledStart)
            .HasColumnType("datetime2");

        builder.Property(t => t.ActualStart)
            .HasColumnType("datetime2");

        builder.Property(t => t.ActualEnd)
            .HasColumnType("datetime2");

        builder.Property(t => t.CreatedAt)
            .HasColumnType("datetime2")
            .HasDefaultValueSql("SYSUTCDATETIME()");

        builder.Property(t => t.RowVersion)
            .IsRowVersion();

        // FKs — all NO ACTION per Hard Rule 2
        builder.HasOne(t => t.Route)
            .WithMany()
            .HasForeignKey(t => t.RouteId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Trips_Route");

        builder.HasOne(t => t.Bus)
            .WithMany()
            .HasForeignKey(t => t.BusId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Trips_Bus");

        builder.HasOne(t => t.Driver)
            .WithMany()
            .HasForeignKey(t => t.DriverId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Trips_Driver");

        builder.HasOne(t => t.StartedByUser)
            .WithMany()
            .HasForeignKey(t => t.StartedBy)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Trips_StartedBy");

        builder.HasOne(t => t.EndedByUser)
            .WithMany()
            .HasForeignKey(t => t.EndedBy)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Trips_EndedBy");

        // Self-reference: a trip cannot cascade-delete its replacement record
        builder.HasOne(t => t.ReplacedTrip)
            .WithMany()
            .HasForeignKey(t => t.ReplacedTripId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Trips_Replaced");

        // Check constraints (schema Hard Rules)
        builder.ToTable(tb =>
        {
            tb.HasCheckConstraint("CHK_Trips_Status",
                "Status IN (0,1,2,3,4)");

            tb.HasCheckConstraint("CHK_Trips_EndRequiresStart",
                "ActualEnd IS NULL OR ActualStart IS NOT NULL");

            tb.HasCheckConstraint("CHK_Trips_EndAfterStart",
                "ActualEnd IS NULL OR ActualStart IS NULL OR ActualEnd >= ActualStart");

            // Status IN (0,3) = Scheduled/Cancelled may lack ActualStart; all others must have it
            tb.HasCheckConstraint("CHK_Trips_StatusConsistency",
                "(Status IN (0,3)) OR ActualStart IS NOT NULL");

            tb.HasCheckConstraint("CHK_Trips_NoSelfReplace",
                "ReplacedTripId IS NULL OR ReplacedTripId <> TripId");
        });

        // Filtered index: active + stale trips (the live working set)
        builder.HasIndex(t => new { t.Status, t.ScheduledStart })
            .HasDatabaseName("IX_Trips_Active")
            .HasFilter("Status IN (0, 1, 4)")
            .IncludeProperties(t => new { t.RouteId, t.BusId, t.DriverId, t.ActualStart });

        // Reporting / date-range queries
        builder.HasIndex(t => new { t.TripDate, t.Status })
            .HasDatabaseName("IX_Trips_Date_Status")
            .IncludeProperties(t => new { t.RouteId, t.DriverId, t.ScheduledStart, t.ActualStart, t.ActualEnd });

        // Double-booking checks and driver schedule
        builder.HasIndex(t => new { t.DriverId, t.TripDate })
            .HasDatabaseName("IX_Trips_Driver_Date");

        builder.HasIndex(t => new { t.BusId, t.TripDate })
            .HasDatabaseName("IX_Trips_Bus_Date");

        builder.HasIndex(t => new { t.RouteId, t.TripDate })
            .HasDatabaseName("IX_Trips_Route_Date");
    }
}
