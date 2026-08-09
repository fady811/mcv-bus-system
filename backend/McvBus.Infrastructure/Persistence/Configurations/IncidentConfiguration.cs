using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class IncidentConfiguration : IEntityTypeConfiguration<Incident>
{
    public void Configure(EntityTypeBuilder<Incident> builder)
    {
        builder.ToTable("Incidents");
        builder.HasKey(i => i.IncidentId);

        builder.Property(i => i.IncidentType).HasConversion<byte>();
        builder.Property(i => i.Severity).HasDefaultValue((byte)2);
        builder.Property(i => i.Description).HasMaxLength(1000);
        builder.Property(i => i.Latitude).HasPrecision(10, 7);
        builder.Property(i => i.Longitude).HasPrecision(10, 7);
        builder.Property(i => i.ReportedAt)
            .HasColumnType("datetime2")
            .HasDefaultValueSql("SYSUTCDATETIME()");
        builder.Property(i => i.IsResolved).HasDefaultValue(false);
        builder.Property(i => i.ResolvedAt).HasColumnType("datetime2");
        builder.Property(i => i.ResolutionNotes).HasMaxLength(1000);

        // Ownership: incident belongs to its trip (Hard Rule 2 — cascade on ownership).
        builder.HasOne(i => i.Trip)
            .WithMany()
            .HasForeignKey(i => i.TripId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("FK_Incidents_Trip");

        // References: driver and resolver history must survive user deletion.
        builder.HasOne(i => i.Driver)
            .WithMany()
            .HasForeignKey(i => i.DriverId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Incidents_Driver");

        builder.HasOne(i => i.Resolver)
            .WithMany()
            .HasForeignKey(i => i.ResolvedBy)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Incidents_Resolver");

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_Incidents_Type",     "IncidentType IN (1,2,3,4)");
            t.HasCheckConstraint("CHK_Incidents_Severity", "Severity IN (1,2,3,4)");
            t.HasCheckConstraint("CHK_Incidents_Resolution",
                "(IsResolved = 0 AND ResolvedBy IS NULL AND ResolvedAt IS NULL) OR " +
                "(IsResolved = 1 AND ResolvedBy IS NOT NULL AND ResolvedAt IS NOT NULL)");
        });

        // Open incidents are the working set; sort by severity descending.
        builder.HasIndex(i => new { i.IsResolved, i.Severity, i.ReportedAt })
            .HasDatabaseName("IX_Incidents_Open")
            .IsDescending(false, true, true)
            .HasFilter("IsResolved = 0");

        builder.HasIndex(i => i.TripId)
            .HasDatabaseName("IX_Incidents_Trip");
    }
}
