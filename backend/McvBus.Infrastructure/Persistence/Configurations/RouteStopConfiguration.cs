using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class RouteStopConfiguration : IEntityTypeConfiguration<RouteStop>
{
    public void Configure(EntityTypeBuilder<RouteStop> builder)
    {
        builder.HasKey(rs => rs.RouteStopId);

        builder.Property(rs => rs.ScheduledTime).HasColumnType("time");
        builder.Property(rs => rs.StopOrder).IsRequired();

        builder.HasOne(rs => rs.Route)
            .WithMany(r => r.RouteStops)
            .HasForeignKey(rs => rs.RouteId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(rs => rs.Stop)
            .WithMany(s => s.RouteStops)
            .HasForeignKey(rs => rs.StopId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.HasIndex(rs => new { rs.RouteId, rs.StopId })
            .HasDatabaseName("UQ_RouteStops_Route_Stop")
            .IsUnique();

        builder.HasIndex(rs => new { rs.RouteId, rs.StopOrder })
            .HasDatabaseName("UQ_RouteStops_Route_Order")
            .IsUnique();

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_RouteStops_Order", "StopOrder >= 1");
        });
    }
}
