using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class PermissionConfiguration : IEntityTypeConfiguration<Permission>
{
    public void Configure(EntityTypeBuilder<Permission> builder)
    {
        builder.ToTable("Permissions");
        builder.HasKey(p => p.PermissionId);
        builder.Property(p => p.PermissionKey).HasMaxLength(60).IsRequired();
        builder.Property(p => p.Description).HasMaxLength(200);
        builder.HasIndex(p => p.PermissionKey).IsUnique().HasDatabaseName("UQ_Permissions_Key");

        builder.HasData(
            new Permission { PermissionId = 1,  PermissionKey = PermissionKeys.ManageUsers,       Description = "Create, edit and deactivate user accounts" },
            new Permission { PermissionId = 2,  PermissionKey = PermissionKeys.ManageBuses,       Description = "Manage the vehicle fleet" },
            new Permission { PermissionId = 3,  PermissionKey = PermissionKeys.ManageRoutes,      Description = "Define routes, stops and schedules" },
            new Permission { PermissionId = 4,  PermissionKey = PermissionKeys.ScheduleTrips,     Description = "Create and modify trip assignments" },
            new Permission { PermissionId = 5,  PermissionKey = PermissionKeys.ApproveRequests,   Description = "Approve or reject employee requests" },
            new Permission { PermissionId = 6,  PermissionKey = PermissionKeys.HandleIncidents,   Description = "Respond to incidents and assign backup buses" },
            new Permission { PermissionId = 7,  PermissionKey = PermissionKeys.ViewReports,       Description = "Access analytics and reporting" },
            new Permission { PermissionId = 8,  PermissionKey = PermissionKeys.ViewLiveMap,       Description = "Monitor live vehicle positions" },
            new Permission { PermissionId = 9,  PermissionKey = PermissionKeys.BroadcastNotify,   Description = "Send broadcast notifications" },
            new Permission { PermissionId = 10, PermissionKey = PermissionKeys.ManagePermissions, Description = "Grant and revoke administrator permissions" },
            new Permission { PermissionId = 11, PermissionKey = PermissionKeys.ViewAuditLogs,     Description = "Read the system audit trail" }
        );
    }
}
