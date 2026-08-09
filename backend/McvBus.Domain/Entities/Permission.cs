namespace McvBus.Domain.Entities;

public class Permission
{
    public int PermissionId { get; set; }
    public string PermissionKey { get; set; } = string.Empty;
    public string? Description { get; set; }

    public ICollection<AdminPermission> AdminPermissions { get; set; } = [];
}
