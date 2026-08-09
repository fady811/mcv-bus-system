using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class SegmentTravelStatsConfiguration : IEntityTypeConfiguration<SegmentTravelStats>
{
    public void Configure(EntityTypeBuilder<SegmentTravelStats> builder)
    {
        builder.HasKey(s => new { s.FromStopId, s.ToStopId, s.DayOfWeek, s.HourSlot });

        builder.Property(s => s.AvgMinutes).HasColumnType("decimal(6,2)");
        builder.Property(s => s.P85Minutes).HasColumnType("decimal(6,2)");
        builder.Property(s => s.SampleCount).HasDefaultValue(0);
        builder.Property(s => s.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

        builder.HasOne(s => s.FromStop)
            .WithMany()
            .HasForeignKey(s => s.FromStopId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.HasOne(s => s.ToStop)
            .WithMany()
            .HasForeignKey(s => s.ToStopId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_SegmentTravelStats_Day",  "DayOfWeek BETWEEN 0 AND 6");
            t.HasCheckConstraint("CHK_SegmentTravelStats_Hour", "HourSlot BETWEEN 0 AND 23");
            t.HasCheckConstraint("CHK_SegmentTravelStats_Distinct", "FromStopId <> ToStopId");
        });
    }
}
