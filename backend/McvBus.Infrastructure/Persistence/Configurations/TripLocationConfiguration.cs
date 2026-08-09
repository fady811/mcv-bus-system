using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class TripLocationConfiguration : IEntityTypeConfiguration<TripLocation>
{
    public void Configure(EntityTypeBuilder<TripLocation> builder)
    {
        builder.ToTable("TripLocations");
        builder.HasKey(l => l.LocationId);

        builder.Property(l => l.ClientPointId).HasMaxLength(50).IsRequired();
        builder.Property(l => l.Latitude).HasPrecision(10, 7);
        builder.Property(l => l.Longitude).HasPrecision(10, 7);
        builder.Property(l => l.Speed).HasPrecision(5, 2);
        builder.Property(l => l.Heading).HasPrecision(5, 2);
        builder.Property(l => l.AccuracyMeters).HasPrecision(6, 2);
        builder.Property(l => l.RecordedAt).HasColumnType("datetime2");
        builder.Property(l => l.ReceivedAt)
            .HasColumnType("datetime2")
            .HasDefaultValueSql("SYSUTCDATETIME()");
        builder.Property(l => l.IsSynced).HasDefaultValue(true);

        builder.HasOne(l => l.Trip)
            .WithMany()
            .HasForeignKey(l => l.TripId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("FK_TripLocations_Trip");

        builder.HasIndex(l => new { l.TripId, l.ClientPointId })
            .HasDatabaseName("UQ_TripLocations_ClientPoint")
            .IsUnique();

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_TripLocations_Latitude", "Latitude BETWEEN -90 AND 90");
            t.HasCheckConstraint("CHK_TripLocations_Longitude", "Longitude BETWEEN -180 AND 180");
            t.HasCheckConstraint("CHK_TripLocations_Speed", "Speed IS NULL OR Speed BETWEEN 0 AND 200");
            t.HasCheckConstraint("CHK_TripLocations_Heading", "Heading IS NULL OR Heading BETWEEN 0 AND 360");
            t.HasCheckConstraint("CHK_TripLocations_Battery", "BatteryLevel IS NULL OR BatteryLevel BETWEEN 0 AND 100");
        });

        builder.HasIndex(l => new { l.TripId, l.RecordedAt })
            .HasDatabaseName("IX_TripLocations_Trip_Recorded")
            .IsDescending(false, true)
            .IncludeProperties(l => new { l.Latitude, l.Longitude, l.Speed, l.Heading, l.AccuracyMeters });

        builder.HasIndex(l => l.TripId)
            .HasDatabaseName("IX_TripLocations_Unsynced")
            .HasFilter("IsSynced = 0");
    }
}
