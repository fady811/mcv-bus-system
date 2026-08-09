using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class BusConfiguration : IEntityTypeConfiguration<Bus>
{
    public void Configure(EntityTypeBuilder<Bus> builder)
    {
        builder.HasKey(b => b.BusId);

        builder.Property(b => b.PlateNumber).HasMaxLength(20).IsRequired();
        builder.Property(b => b.Status)
            .HasColumnType("tinyint")
            .HasConversion<byte>();
        builder.Property(b => b.IsBackup).HasDefaultValue(false);
        builder.Property(b => b.Status).HasDefaultValue(BusStatus.Available);
        builder.Property(b => b.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        builder.Property(b => b.RowVersion).IsRowVersion();

        builder.HasOne(b => b.Deleter)
            .WithMany()
            .HasForeignKey(b => b.DeletedBy)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired(false);

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_Buses_Status",   "Status IN (0,1,2,3)");
            t.HasCheckConstraint("CHK_Buses_Capacity", "Capacity BETWEEN 1 AND 120");
        });

        // Filtered unique index: plate unique only among non-retired buses
        builder.HasIndex(b => b.PlateNumber)
            .HasDatabaseName("UQ_Buses_Plate_Active")
            .HasFilter("DeletedAt IS NULL")
            .IsUnique();

        builder.HasQueryFilter(b => b.DeletedAt == null);
    }
}
