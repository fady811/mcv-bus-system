using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class TripLocationHistoryConfiguration : IEntityTypeConfiguration<TripLocationHistory>
{
    public void Configure(EntityTypeBuilder<TripLocationHistory> builder)
    {
        builder.ToTable("TripLocationsHistory");
        builder.HasKey(l => l.LocationId);
        builder.Property(l => l.LocationId).ValueGeneratedNever();

        builder.Property(l => l.Latitude).HasPrecision(10, 7);
        builder.Property(l => l.Longitude).HasPrecision(10, 7);
        builder.Property(l => l.Speed).HasPrecision(5, 2);
        builder.Property(l => l.RecordedAt).HasColumnType("datetime2");
    }
}
