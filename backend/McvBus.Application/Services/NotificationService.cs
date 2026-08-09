using McvBus.Application.Common;
using McvBus.Application.DTOs.Notifications;
using McvBus.Application.Interfaces;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class NotificationService : INotificationService
{
    private readonly AppDbContext _db;
    private readonly IPushSender _pushSender;

    public NotificationService(AppDbContext db, IPushSender pushSender)
    {
        _db = db;
        _pushSender = pushSender;
    }

    public async Task<IReadOnlyList<NotificationDto>> GetNotificationsAsync(int userId, NotificationListQuery query, CancellationToken ct)
    {
        var q = _db.Notifications.Where(n => n.UserId == userId);

        if (query.IsRead.HasValue)
            q = q.Where(n => n.IsRead == query.IsRead.Value);
        if (query.Type.HasValue)
            q = q.Where(n => n.NotificationType == query.Type.Value);

        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        return await q
            .OrderByDescending(n => n.CreatedAt)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(n => new NotificationDto(
                n.NotificationId, n.NotificationType, n.Title, n.Body,
                n.RelatedEntityType, n.RelatedEntityId, n.IsRead, n.CreatedAt))
            .ToListAsync(ct);
    }

    public Task<int> GetUnreadCountAsync(int userId, CancellationToken ct) =>
        _db.Notifications.CountAsync(n => n.UserId == userId && !n.IsRead, ct);

    public async Task MarkAsReadAsync(int userId, long notificationId, CancellationToken ct)
    {
        var notification = await _db.Notifications
            .FirstOrDefaultAsync(n => n.NotificationId == notificationId && n.UserId == userId, ct)
            ?? throw new NotFoundException("Notification", notificationId);

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            await _db.SaveChangesAsync(ct);
        }
    }

    public async Task MarkAllAsReadAsync(int userId, CancellationToken ct)
    {
        await _db.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(setters => setters.SetProperty(n => n.IsRead, true), ct);
    }

    public async Task<BroadcastResult> BroadcastAsync(BroadcastRequest request, int adminUserId, CancellationToken ct)
    {
        List<int> recipientIds = request.TargetType switch
        {
            "Route" => await _db.EmployeeRoutes
                .Where(er => er.RouteId == request.TargetId!.Value)
                .Select(er => er.UserId)
                .Distinct()
                .ToListAsync(ct),

            "Trip" => await ResolveTripRecipientsAsync(request.TargetId!.Value, ct),

            "Role" => await _db.Users
                .Where(u => u.RoleId == (byte)request.TargetId!.Value)
                .Select(u => u.UserId)
                .ToListAsync(ct),

            "AllUsers" => await _db.Users.Select(u => u.UserId).ToListAsync(ct),

            _ => throw new ValidationException(new Dictionary<string, string[]>
            {
                ["targetType"] = [$"Unknown target type '{request.TargetType}'."]
            })
        };

        await NotifyUsersAsync(recipientIds, NotificationType.Broadcast, request.Title, request.Body, ct: ct);

        return new BroadcastResult(recipientIds.Count);
    }

    public async Task NotifyUserAsync(
        int userId, NotificationType type, string title, string body,
        string? relatedEntityType = null, int? relatedEntityId = null, CancellationToken ct = default)
    {
        var user = await _db.Users.FindAsync([userId], ct);
        if (user is null) return;

        var notification = new Notification
        {
            UserId = userId,
            NotificationType = type,
            Title = title,
            Body = body,
            RelatedEntityType = relatedEntityType,
            RelatedEntityId = relatedEntityId,
            IsRead = false,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Notifications.Add(notification);
        await _db.SaveChangesAsync(ct);

        if (string.IsNullOrEmpty(user.FcmToken)) return;

        IReadOnlyDictionary<string, string>? data = relatedEntityType is null
            ? null
            : new Dictionary<string, string>
            {
                ["relatedEntityType"] = relatedEntityType,
                ["relatedEntityId"] = relatedEntityId?.ToString() ?? "",
            };

        var result = await _pushSender.SendAsync(user.FcmToken, title, body, data, ct);

        _db.NotificationDeliveries.Add(new NotificationDelivery
        {
            NotificationId = notification.NotificationId,
            FcmMessageId = result.MessageId,
            Status = result.Success ? DeliveryStatus.Sent : DeliveryStatus.Failed,
            FailureCode = result.FailureCode,
            SentAt = result.Success ? DateTime.UtcNow : null,
        });

        if (result.IsInvalidToken)
            user.FcmToken = null;

        await _db.SaveChangesAsync(ct);
    }

    public async Task NotifyUsersAsync(
        IEnumerable<int> userIds, NotificationType type, string title, string body,
        string? relatedEntityType = null, int? relatedEntityId = null, CancellationToken ct = default)
    {
        var distinctIds = userIds.Distinct().ToList();
        if (distinctIds.Count == 0) return;

        // Load recipients in one query so we have their FCM tokens.
        var users = await _db.Users
            .Where(u => distinctIds.Contains(u.UserId))
            .Select(u => new { u.UserId, u.FcmToken })
            .ToListAsync(ct);

        // Bulk-insert one notification per recipient, then persist everything at once.
        var now = DateTime.UtcNow;
        var notifications = users.Select(u => new Notification
        {
            UserId = u.UserId,
            NotificationType = type,
            Title = title,
            Body = body,
            RelatedEntityType = relatedEntityType,
            RelatedEntityId = relatedEntityId,
            IsRead = false,
            CreatedAt = now,
        }).ToList();

        _db.Notifications.AddRange(notifications);
        await _db.SaveChangesAsync(ct);

        // Collect tokens for push delivery.
        var tokenMap = users
            .Where(u => !string.IsNullOrEmpty(u.FcmToken))
            .Select(u => (u.UserId, Token: u.FcmToken!))
            .ToList();

        if (tokenMap.Count == 0) return;

        IReadOnlyDictionary<string, string>? data = relatedEntityType is null
            ? null
            : new Dictionary<string, string>
            {
                ["relatedEntityType"] = relatedEntityType,
                ["relatedEntityId"] = relatedEntityId?.ToString() ?? "",
            };

        var results = await _pushSender.SendBatchAsync(tokenMap.Select(t => t.Token).ToList(), title, body, data, ct);

        // Record delivery rows and clear invalid tokens.
        var notifByUser = notifications.ToDictionary(n => n.UserId);
        var invalidUserIds = new List<int>();
        for (var i = 0; i < tokenMap.Count; i++)
        {
            var (userId, _) = tokenMap[i];
            var result = results[i];
            if (!notifByUser.TryGetValue(userId, out var notif)) continue;

            _db.NotificationDeliveries.Add(new NotificationDelivery
            {
                NotificationId = notif.NotificationId,
                FcmMessageId = result.MessageId,
                Status = result.Success ? DeliveryStatus.Sent : DeliveryStatus.Failed,
                FailureCode = result.FailureCode,
                SentAt = result.Success ? now : null,
            });

            if (result.IsInvalidToken)
                invalidUserIds.Add(userId);
        }

        if (invalidUserIds.Count > 0)
            await _db.Users
                .Where(u => invalidUserIds.Contains(u.UserId))
                .ExecuteUpdateAsync(s => s.SetProperty(u => u.FcmToken, (string?)null), ct);

        await _db.SaveChangesAsync(ct);
    }

    private async Task<List<int>> ResolveTripRecipientsAsync(int tripId, CancellationToken ct)
    {
        var trip = await _db.Trips.FindAsync([tripId], ct)
            ?? throw new NotFoundException("Trip", tripId);

        return await _db.EmployeeRoutes
            .Where(er => er.RouteId == trip.RouteId)
            .Select(er => er.UserId)
            .Distinct()
            .ToListAsync(ct);
    }
}
