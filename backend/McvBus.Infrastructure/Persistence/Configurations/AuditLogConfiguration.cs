using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
{
    public void Configure(EntityTypeBuilder<AuditLog> builder)
    {
        builder.HasKey(a => a.AuditLogId);
        builder.Property(a => a.AuditLogId).UseIdentityColumn();

        builder.Property(a => a.Action).HasMaxLength(50).IsRequired();
        builder.Property(a => a.Entity).HasMaxLength(50).IsRequired();
        builder.Property(a => a.EntityId).HasMaxLength(50).IsRequired();
        builder.Property(a => a.OldValues).HasColumnType("nvarchar(max)");
        builder.Property(a => a.NewValues).HasColumnType("nvarchar(max)");
        builder.Property(a => a.IpAddress).HasMaxLength(45);
        builder.Property(a => a.UserAgent).HasMaxLength(255);
        builder.Property(a => a.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

        // NO ACTION — audit trail must survive user deletion (Hard Rule 3)
        builder.HasOne(a => a.Actor)
            .WithMany()
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.NoAction)
            .IsRequired(false);

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_AuditLogs_JsonOld",
                "OldValues IS NULL OR ISJSON(OldValues) = 1");
            t.HasCheckConstraint("CHK_AuditLogs_JsonNew",
                "NewValues IS NULL OR ISJSON(NewValues) = 1");
        });

        builder.HasIndex(a => new { a.UserId, a.CreatedAt })
            .HasDatabaseName("IX_AuditLogs_User_Time");
        builder.HasIndex(a => new { a.Entity, a.EntityId, a.CreatedAt })
            .HasDatabaseName("IX_AuditLogs_Entity");
    }
}
