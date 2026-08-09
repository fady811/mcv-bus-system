using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class StopChangeRequestConfiguration : IEntityTypeConfiguration<StopChangeRequest>
{
    public void Configure(EntityTypeBuilder<StopChangeRequest> builder)
    {
        builder.ToTable("StopChangeRequests");
        builder.HasKey(s => s.RequestId);
        builder.Property(s => s.RequestId).ValueGeneratedNever();

        builder.HasOne(s => s.Stop)
            .WithMany()
            .HasForeignKey(s => s.RequestedStopId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_StopChangeRequests_Stop");
    }
}
