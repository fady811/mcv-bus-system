using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class LateArrivalRequestConfiguration : IEntityTypeConfiguration<LateArrivalRequest>
{
    public void Configure(EntityTypeBuilder<LateArrivalRequest> builder)
    {
        builder.ToTable("LateArrivalRequests");
        builder.HasKey(l => l.RequestId);
        builder.Property(l => l.RequestId).ValueGeneratedNever();

        builder.Property(l => l.ExpectedArrivalTime).HasColumnType("time");
    }
}
