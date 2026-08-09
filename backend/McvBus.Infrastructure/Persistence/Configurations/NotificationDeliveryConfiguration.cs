using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class NotificationDeliveryConfiguration : IEntityTypeConfiguration<NotificationDelivery>
{
    public void Configure(EntityTypeBuilder<NotificationDelivery> builder)
    {
        builder.ToTable("NotificationDelivery");
        builder.HasKey(d => d.Id);

        builder.Property(d => d.FcmMessageId).HasMaxLength(100);
        builder.Property(d => d.Status).HasConversion<byte>().HasDefaultValue(Domain.Enums.DeliveryStatus.Pending);
        builder.Property(d => d.FailureCode).HasMaxLength(100);
        builder.Property(d => d.SentAt).HasColumnType("datetime2");
        builder.Property(d => d.DeliveredAt).HasColumnType("datetime2");

        builder.HasOne(d => d.Notification)
            .WithMany(n => n.Deliveries)
            .HasForeignKey(d => d.NotificationId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("FK_NotificationDelivery_Notification");

        builder.ToTable(t =>
            t.HasCheckConstraint("CHK_NotificationDelivery_Status", "Status IN (0,1,2,3)"));
    }
}
