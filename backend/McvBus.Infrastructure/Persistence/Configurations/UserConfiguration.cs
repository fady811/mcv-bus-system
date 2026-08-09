using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Users");
        builder.HasKey(u => u.UserId);

        builder.Property(u => u.EmployeeNumber).HasMaxLength(20).IsRequired();
        builder.Property(u => u.FullName).HasMaxLength(100).IsRequired();
        builder.Property(u => u.PasswordHash).IsRequired();
        builder.Property(u => u.PhoneNumber).HasMaxLength(20);
        builder.Property(u => u.FcmToken);
        builder.Property(u => u.IsActive).HasDefaultValue(true);
        builder.Property(u => u.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        builder.Property(u => u.RowVersion).IsRowVersion();

        builder.HasIndex(u => u.EmployeeNumber)
               .IsUnique()
               .HasDatabaseName("UQ_Users_EmployeeNumber");

        // RoleId FK — NoAction so deleting a role doesn't cascade
        builder.HasOne(u => u.Role)
               .WithMany(r => r.Users)
               .HasForeignKey(u => u.RoleId)
               .OnDelete(DeleteBehavior.NoAction)
               .HasConstraintName("FK_Users_Roles");

        // Self-referencing DeletedBy FK — NoAction
        builder.HasOne(u => u.Deleter)
               .WithMany()
               .HasForeignKey(u => u.DeletedBy)
               .IsRequired(false)
               .OnDelete(DeleteBehavior.NoAction)
               .HasConstraintName("FK_Users_Deleter");

        // DefaultStopId FK — NoAction (deleting a stop must not cascade to users)
        builder.HasOne<Stop>()
               .WithMany()
               .HasForeignKey(u => u.DefaultStopId)
               .IsRequired(false)
               .OnDelete(DeleteBehavior.NoAction)
               .HasConstraintName("FK_Users_DefaultStop");

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_Users_DeletionPaired",
                "(DeletedAt IS NULL AND DeletedBy IS NULL) OR (DeletedAt IS NOT NULL AND DeletedBy IS NOT NULL)");
            t.HasCheckConstraint("CHK_Users_DeletedImpliesInactive",
                "DeletedAt IS NULL OR IsActive = 0");
        });

        // Global soft-delete filter
        builder.HasQueryFilter(u => u.DeletedAt == null);
    }
}
