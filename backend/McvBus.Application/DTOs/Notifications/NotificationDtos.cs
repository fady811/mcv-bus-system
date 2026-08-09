using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Notifications;

public record NotificationDto(
    long NotificationId,
    NotificationType NotificationType,
    string Title,
    string Body,
    string? RelatedEntityType,
    int? RelatedEntityId,
    bool IsRead,
    DateTime CreatedAt
);

public record NotificationListQuery(bool? IsRead, NotificationType? Type, int Page = 1, int PageSize = 20);

public record UnreadCountDto(int Count);

public record BroadcastRequest(string Title, string Body, string TargetType, int? TargetId);

public record BroadcastResult(int RecipientCount);
