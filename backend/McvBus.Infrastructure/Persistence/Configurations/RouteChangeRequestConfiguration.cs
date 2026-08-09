using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class RouteChangeRequestConfiguration : IEntityTypeConfiguration<RouteChangeRequest>
{
    public void Configure(EntityTypeBuilder<RouteChangeRequest> builder)
    {
        builder.ToTable("RouteChangeRequests");
        builder.HasKey(r => r.RequestId);
        builder.Property(r => r.RequestId).ValueGeneratedNever();

        builder.HasOne(r => r.Route)
            .WithMany()
            .HasForeignKey(r => r.RequestedRouteId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_RouteChangeRequests_Route");

        builder.HasOne(r => r.Stop)
            .WithMany()
            .HasForeignKey(r => r.RequestedStopId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_RouteChangeRequests_Stop");
    }
}
