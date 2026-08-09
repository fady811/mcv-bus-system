using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class RoleConfiguration : IEntityTypeConfiguration<Role>
{
    public void Configure(EntityTypeBuilder<Role> builder)
    {
        builder.ToTable("Roles");
        builder.HasKey(r => r.RoleId);
        builder.Property(r => r.RoleId).ValueGeneratedNever();
        builder.Property(r => r.RoleName).HasMaxLength(20).IsRequired();
        builder.HasIndex(r => r.RoleName).IsUnique().HasDatabaseName("UQ_Roles_RoleName");

        builder.HasData(
            new Role { RoleId = 1, RoleName = RoleName.SuperAdmin },
            new Role { RoleId = 2, RoleName = RoleName.Admin },
            new Role { RoleId = 3, RoleName = RoleName.Driver },
            new Role { RoleId = 4, RoleName = RoleName.Employee }
        );
    }
}
