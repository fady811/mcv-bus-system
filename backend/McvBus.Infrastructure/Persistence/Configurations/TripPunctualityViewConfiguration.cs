using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class TripPunctualityViewConfiguration : IEntityTypeConfiguration<TripPunctualityView>
{
    public void Configure(EntityTypeBuilder<TripPunctualityView> builder)
    {
        builder.HasNoKey();
        builder.ToView("vw_TripPunctuality");

        builder.Property(v => v.RouteName).HasMaxLength(200);
        builder.Property(v => v.DriverName).HasMaxLength(200);
    }
}
