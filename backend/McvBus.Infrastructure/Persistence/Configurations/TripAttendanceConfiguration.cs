using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class TripAttendanceConfiguration : IEntityTypeConfiguration<TripAttendance>
{
    public void Configure(EntityTypeBuilder<TripAttendance> builder)
    {
        builder.ToTable("TripAttendance");
        builder.HasKey(a => a.Id);

        builder.Property(a => a.Status)
            .HasConversion<byte>()
            .HasDefaultValue(AttendanceStatus.Unknown);

        builder.HasIndex(a => new { a.TripId, a.UserId })
            .IsUnique()
            .HasDatabaseName("UQ_TripAttendance");

        // Ownership: attendance record belongs to the trip (Hard Rule 2).
        builder.HasOne(a => a.Trip)
            .WithMany()
            .HasForeignKey(a => a.TripId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("FK_TripAttendance_Trip");

        // Reference: employee history must survive user deletion.
        builder.HasOne(a => a.User)
            .WithMany()
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_TripAttendance_User");

        builder.ToTable(t =>
            t.HasCheckConstraint("CHK_TripAttendance_Status", "Status IN (0,1,2,3)"));
    }
}
