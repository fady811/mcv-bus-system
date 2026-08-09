using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class AbsenceRequestConfiguration : IEntityTypeConfiguration<AbsenceRequest>
{
    public void Configure(EntityTypeBuilder<AbsenceRequest> builder)
    {
        builder.ToTable("AbsenceRequests");
        builder.HasKey(a => a.RequestId);
        builder.Property(a => a.RequestId).ValueGeneratedNever();

        builder.Property(a => a.AbsenceReason)
            .HasConversion<byte>()
            .HasDefaultValue(AbsenceReason.Other);

        builder.HasOne(a => a.Trip)
            .WithMany()
            .HasForeignKey(a => a.TripId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_AbsenceRequests_Trip");

        builder.ToTable(t =>
            t.HasCheckConstraint("CHK_AbsenceRequests_Reason", "AbsenceReason IN (1,2,3)"));
    }
}
