namespace McvBus.Domain.Entities;

public class User
{
    public int UserId { get; set; }
    public string EmployeeNumber { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public byte RoleId { get; set; }
    public int? DefaultStopId { get; set; }
    public bool CanSelectOwnRoute { get; set; }
    public string? FcmToken { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? LastLoginAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public DateTime? DeletedAt { get; set; }
    public int? DeletedBy { get; set; }
    public byte[]? RowVersion { get; set; }

    public Role Role { get; set; } = null!;
    public User? Deleter { get; set; }
    public ICollection<AdminPermission> AdminPermissions { get; set; } = [];
    public ICollection<RefreshToken> RefreshTokens { get; set; } = [];
    public ICollection<EmployeeRoute> EmployeeRoutes { get; set; } = [];
}
