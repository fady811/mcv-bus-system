using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class StopConfiguration : IEntityTypeConfiguration<Stop>
{
    public void Configure(EntityTypeBuilder<Stop> builder)
    {
        builder.HasKey(s => s.StopId);

        builder.Property(s => s.StopName).HasMaxLength(100).IsRequired();
        builder.Property(s => s.Latitude).HasPrecision(10, 7);
        builder.Property(s => s.Longitude).HasPrecision(10, 7);
        builder.Property(s => s.GeofenceRadius).HasDefaultValue(500);
        builder.Property(s => s.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        builder.Property(s => s.RowVersion).IsRowVersion();

        builder.HasOne(s => s.Deleter)
            .WithMany()
            .HasForeignKey(s => s.DeletedBy)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired(false);

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_Stops_Latitude",  "Latitude  BETWEEN -90  AND 90");
            t.HasCheckConstraint("CHK_Stops_Longitude", "Longitude BETWEEN -180 AND 180");
            t.HasCheckConstraint("CHK_Stops_Radius",    "GeofenceRadius BETWEEN 100 AND 2000");
        });

        builder.HasQueryFilter(s => s.DeletedAt == null);
    }
}
