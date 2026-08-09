namespace McvBus.Domain.Entities;

public class AdminPermission
{
    public int UserId { get; set; }
    public int PermissionId { get; set; }
    public int GrantedBy { get; set; }
    public DateTime GrantedAt { get; set; }

    public User User { get; set; } = null!;
    public Permission Permission { get; set; } = null!;
    public User Granter { get; set; } = null!;
}
