using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class SystemSettingsConfiguration : IEntityTypeConfiguration<SystemSettings>
{
    public void Configure(EntityTypeBuilder<SystemSettings> builder)
    {
        builder.HasKey(s => s.SettingKey);
        builder.Property(s => s.SettingKey).HasMaxLength(60);
        builder.Property(s => s.SettingValue).HasMaxLength(200).IsRequired();
        builder.Property(s => s.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

        builder.HasOne(s => s.UpdatedByUser)
            .WithMany()
            .HasForeignKey(s => s.UpdatedBy)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired(false);

        builder.HasData(
            new SystemSettings { SettingKey = "DelayAlertThresholdMinutes", SettingValue = "10" },
            new SystemSettings { SettingKey = "DefaultGeofenceRadius",      SettingValue = "500" },
            new SystemSettings { SettingKey = "LocationIntervalSeconds",    SettingValue = "12" },
            new SystemSettings { SettingKey = "RatingWindowHours",          SettingValue = "48" },
            new SystemSettings { SettingKey = "EtaCacheSeconds",            SettingValue = "30" },
            new SystemSettings { SettingKey = "StaleTripMinutes",           SettingValue = "10" },
            new SystemSettings { SettingKey = "AbandonTripMinutes",         SettingValue = "30" },
            new SystemSettings { SettingKey = "AccessTokenMinutes",         SettingValue = "5" },
            new SystemSettings { SettingKey = "EtaMinSampleCount",          SettingValue = "10" }
        );
    }
}
