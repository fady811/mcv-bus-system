namespace McvBus.Domain.Entities;

public class RefreshToken
{
    public long Id { get; set; }
    public int UserId { get; set; }
    public string TokenHash { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public long? ReplacedByTokenId { get; set; }
    public string? DeviceInfo { get; set; }
    public DateTime CreatedAt { get; set; }

    public User User { get; set; } = null!;
    public RefreshToken? ReplacedBy { get; set; }

    public bool IsActive => RevokedAt is null && DateTime.UtcNow < ExpiresAt;
    public bool IsConsumed => ReplacedByTokenId is not null;
}
