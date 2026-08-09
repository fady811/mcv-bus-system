using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

public class NotificationDelivery
{
    public long Id { get; set; }
    public long NotificationId { get; set; }
    public string? FcmMessageId { get; set; }
    public DeliveryStatus Status { get; set; } = DeliveryStatus.Pending;
    public string? FailureCode { get; set; }
    public DateTime? SentAt { get; set; }
    public DateTime? DeliveredAt { get; set; }

    public Notification Notification { get; set; } = null!;
}
