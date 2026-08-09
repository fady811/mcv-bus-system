using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class RouteConfiguration : IEntityTypeConfiguration<Route>
{
    public void Configure(EntityTypeBuilder<Route> builder)
    {
        builder.HasKey(r => r.RouteId);

        builder.Property(r => r.RouteName).HasMaxLength(100).IsRequired();
        builder.Property(r => r.Direction).HasColumnType("tinyint");
        builder.Property(r => r.IsActive).HasDefaultValue(true);
        builder.Property(r => r.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        builder.Property(r => r.RowVersion).IsRowVersion();

        builder.HasOne(r => r.Deleter)
            .WithMany()
            .HasForeignKey(r => r.DeletedBy)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired(false);

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_Routes_Direction", "Direction IN (1,2)");
        });

        // Filtered unique index: name+direction unique only among non-deleted routes
        builder.HasIndex(r => new { r.RouteName, r.Direction })
            .HasDatabaseName("UQ_Routes_Name_Active")
            .HasFilter("DeletedAt IS NULL")
            .IsUnique();

        builder.HasQueryFilter(r => r.DeletedAt == null);
    }
}
