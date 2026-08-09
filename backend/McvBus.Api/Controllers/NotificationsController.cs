using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Notifications;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/notifications")]
[Authorize]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _notifications;
    private readonly ICurrentUserService _currentUser;

    public NotificationsController(INotificationService notifications, ICurrentUserService currentUser)
    {
        _notifications = notifications;
        _currentUser = currentUser;
    }

    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetNotifications([FromQuery] NotificationListQuery query, CancellationToken ct)
    {
        var result = await _notifications.GetNotificationsAsync(_currentUser.UserId, query, ct);
        return Ok(result);
    }

    [HttpGet("unread-count")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUnreadCount(CancellationToken ct)
    {
        var count = await _notifications.GetUnreadCountAsync(_currentUser.UserId, ct);
        return Ok(new UnreadCountDto(count));
    }

    [HttpPost("{id:long}/read")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MarkAsRead(long id, CancellationToken ct)
    {
        await _notifications.MarkAsReadAsync(_currentUser.UserId, id, ct);
        return NoContent();
    }

    [HttpPost("read-all")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> MarkAllAsRead(CancellationToken ct)
    {
        await _notifications.MarkAllAsReadAsync(_currentUser.UserId, ct);
        return NoContent();
    }

    [HttpPost("broadcast")]
    [RequirePermission(PermissionKeys.BroadcastNotify)]
    [EnableRateLimiting("Broadcast")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Broadcast([FromBody] BroadcastRequest request, CancellationToken ct)
    {
        var result = await _notifications.BroadcastAsync(request, _currentUser.UserId, ct);
        return Ok(result);
    }
}
