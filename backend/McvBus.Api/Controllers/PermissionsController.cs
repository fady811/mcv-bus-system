using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Permissions;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Authorize]
public class PermissionsController : ControllerBase
{
    private readonly IPermissionService _permissions;
    private readonly ICurrentUserService _currentUser;

    public PermissionsController(IPermissionService permissions, ICurrentUserService currentUser)
    {
        _permissions = permissions;
        _currentUser = currentUser;
    }

    [HttpGet("api/v1/permissions")]
    [RequirePermission(PermissionKeys.ManagePermissions)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPermissions(CancellationToken ct)
    {
        var result = await _permissions.GetPermissionsAsync(ct);
        return Ok(result);
    }

    [HttpGet("api/v1/users/{id:int}/permissions")]
    [RequirePermission(PermissionKeys.ManagePermissions)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetUserPermissions(int id, CancellationToken ct)
    {
        var result = await _permissions.GetUserPermissionsAsync(id, ct);
        return Ok(result);
    }

    [HttpPut("api/v1/users/{id:int}/permissions")]
    [Authorize(Policy = "Role:SuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateUserPermissions(
        int id,
        [FromBody] UpdateUserPermissionsRequest request,
        CancellationToken ct)
    {
        var result = await _permissions.UpdateUserPermissionsAsync(
            id, request, _currentUser.UserId, _currentUser.IpAddress, ct);
        return Ok(result);
    }
}
