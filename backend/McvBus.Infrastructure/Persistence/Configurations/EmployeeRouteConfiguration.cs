using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class EmployeeRouteConfiguration : IEntityTypeConfiguration<EmployeeRoute>
{
    public void Configure(EntityTypeBuilder<EmployeeRoute> builder)
    {
        builder.HasKey(er => new { er.UserId, er.RouteId });

        builder.Property(er => er.AssignedByAdmin).HasDefaultValue(true);
        builder.Property(er => er.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

        builder.HasOne(er => er.User)
            .WithMany(u => u.EmployeeRoutes)
            .HasForeignKey(er => er.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(er => er.Route)
            .WithMany(r => r.EmployeeRoutes)
            .HasForeignKey(er => er.RouteId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.HasOne(er => er.Stop)
            .WithMany(s => s.EmployeeRoutes)
            .HasForeignKey(er => er.StopId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.HasIndex(er => new { er.RouteId, er.StopId })
            .HasDatabaseName("IX_EmployeeRoutes_Route");
    }
}
