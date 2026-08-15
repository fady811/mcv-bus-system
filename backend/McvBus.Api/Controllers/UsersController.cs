using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Users;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/users")]
[Authorize]
public class UsersController : ControllerBase
{
    private readonly IUserService _users;
    private readonly ICurrentUserService _currentUser;

    public UsersController(IUserService users, ICurrentUserService currentUser)
    {
        _users = users;
        _currentUser = currentUser;
    }

    [HttpGet]
    [RequirePermission(PermissionKeys.ManageUsers)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUsers([FromQuery] UserListQuery query, CancellationToken ct)
    {
        var result = await _users.GetUsersAsync(query, ct);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetUser(int id, CancellationToken ct)
    {
        // Self-access is always allowed; otherwise require ManageUsers
        var isSelf = _currentUser.UserId == id;
        var hasPermission = _currentUser.Permissions.Contains(PermissionKeys.ManageUsers)
            || _currentUser.Role == RoleName.SuperAdmin;

        if (!isSelf && !hasPermission)
            return Forbid();

        var user = await _users.GetUserByIdAsync(id, ct);
        return Ok(user);
    }

    [HttpPost]
    [RequirePermission(PermissionKeys.ManageUsers)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest request, CancellationToken ct)
    {
        // Non-SuperAdmin cannot create a SuperAdmin
        if (request.RoleName == RoleName.SuperAdmin && _currentUser.Role != RoleName.SuperAdmin)
            return Forbid();

        var user = await _users.CreateUserAsync(request, _currentUser.UserId, ct);
        return CreatedAtAction(nameof(GetUser), new { id = user.UserId }, user);
    }

    [HttpPut("{id:int}")]
    [RequirePermission(PermissionKeys.ManageUsers)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> UpdateUser(int id, [FromBody] UpdateUserRequest request, CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        if (string.IsNullOrEmpty(ifMatch))
            return BadRequest(new { code = "IF_MATCH_REQUIRED", title = "If-Match header is required." });

        byte[] rowVersion;
        try { rowVersion = Convert.FromBase64String(ifMatch.Trim('"')); }
        catch { return BadRequest(new { code = "INVALID_IF_MATCH", title = "If-Match value is not valid base64." }); }

        // Non-SuperAdmin cannot promote to SuperAdmin
        if (request.RoleName == RoleName.SuperAdmin && _currentUser.Role != RoleName.SuperAdmin)
            return Forbid();

        var user = await _users.UpdateUserAsync(id, request, rowVersion, ct);
        return Ok(user);
    }

    [HttpDelete("{id:int}")]
    [RequirePermission(PermissionKeys.ManageUsers)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteUser(int id, CancellationToken ct)
    {
        await _users.DeleteUserAsync(id, _currentUser.UserId, ct);
        return NoContent();
    }

    [HttpPatch("{id:int}/fcm-token")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> UpdateFcmToken(int id, [FromBody] FcmTokenRequest request, CancellationToken ct)
    {
        if (_currentUser.UserId != id)
            return Forbid();

        await _users.UpdateFcmTokenAsync(id, request.FcmToken, ct);
        return NoContent();
    }

    [HttpGet("{id:int}/routes")]
    [RequirePermission(PermissionKeys.ManageUsers)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUserRoutes(int id, CancellationToken ct)
    {
        var routes = await _users.GetUserRoutesAsync(id, ct);
        return Ok(routes);
    }

    [HttpPut("{id:int}/routes")]
    [RequirePermission(PermissionKeys.ManageUsers)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateUserRoutes(int id, [FromBody] UpdateUserRoutesRequest request, CancellationToken ct)
    {
        var routes = await _users.UpdateUserRoutesAsync(id, request, _currentUser.UserId, ct);
        return Ok(routes);
    }
}
