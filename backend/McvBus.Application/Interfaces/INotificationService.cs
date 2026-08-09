using McvBus.Application.DTOs.Notifications;
using McvBus.Domain.Enums;

namespace McvBus.Application.Interfaces;

public interface INotificationService
{
    Task<IReadOnlyList<NotificationDto>> GetNotificationsAsync(int userId, NotificationListQuery query, CancellationToken ct);
    Task<int> GetUnreadCountAsync(int userId, CancellationToken ct);
    Task MarkAsReadAsync(int userId, long notificationId, CancellationToken ct);
    Task MarkAllAsReadAsync(int userId, CancellationToken ct);
    Task<BroadcastResult> BroadcastAsync(BroadcastRequest request, int adminUserId, CancellationToken ct);

    Task NotifyUserAsync(
        int userId, NotificationType type, string title, string body,
        string? relatedEntityType = null, int? relatedEntityId = null, CancellationToken ct = default);

    Task NotifyUsersAsync(
        IEnumerable<int> userIds, NotificationType type, string title, string body,
        string? relatedEntityType = null, int? relatedEntityId = null, CancellationToken ct = default);
}
