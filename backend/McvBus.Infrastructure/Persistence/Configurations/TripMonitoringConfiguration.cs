using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class TripMonitoringConfiguration : IEntityTypeConfiguration<TripMonitoring>
{
    public void Configure(EntityTypeBuilder<TripMonitoring> builder)
    {
        builder.HasKey(m => m.TripId);
        builder.Property(m => m.HeartbeatStatus).HasDefaultValue(HeartbeatStatus.Healthy);
        builder.Property(m => m.CheckCount).HasDefaultValue(0);

        // Cascade from Trip (ownership)
        builder.HasOne(m => m.Trip)
            .WithOne()
            .HasForeignKey<TripMonitoring>(m => m.TripId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.ToTable("TripMonitoring", t =>
            t.HasCheckConstraint("CHK_TripMonitoring_Status",
                "HeartbeatStatus IN (0, 1, 2)"));

        builder.HasIndex(m => new { m.HeartbeatStatus, m.LastLocationAt })
            .HasDatabaseName("IX_TripMonitoring_Status");
    }
}
