using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class AdminPermissionConfiguration : IEntityTypeConfiguration<AdminPermission>
{
    public void Configure(EntityTypeBuilder<AdminPermission> builder)
    {
        builder.ToTable("AdminPermissions");
        builder.HasKey(ap => new { ap.UserId, ap.PermissionId });

        builder.Property(ap => ap.GrantedAt).HasDefaultValueSql("SYSUTCDATETIME()");

        builder.HasOne(ap => ap.User)
               .WithMany(u => u.AdminPermissions)
               .HasForeignKey(ap => ap.UserId)
               .OnDelete(DeleteBehavior.Cascade)
               .HasConstraintName("FK_AdminPermissions_User");

        builder.HasOne(ap => ap.Permission)
               .WithMany(p => p.AdminPermissions)
               .HasForeignKey(ap => ap.PermissionId)
               .OnDelete(DeleteBehavior.Cascade)
               .HasConstraintName("FK_AdminPermissions_Perm");

        builder.HasOne(ap => ap.Granter)
               .WithMany()
               .HasForeignKey(ap => ap.GrantedBy)
               .OnDelete(DeleteBehavior.NoAction)
               .HasConstraintName("FK_AdminPermissions_Granter");
    }
}
