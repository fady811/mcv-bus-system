using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Routes;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/routes")]
[Authorize]
public class RoutesController : ControllerBase
{
    private readonly IRouteService _routes;
    private readonly ICurrentUserService _currentUser;

    public RoutesController(IRouteService routes, ICurrentUserService currentUser)
    {
        _routes = routes;
        _currentUser = currentUser;
    }

    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRoutes([FromQuery] RouteListQuery query, CancellationToken ct)
    {
        var result = await _routes.GetRoutesAsync(query, ct);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetRoute(int id, CancellationToken ct)
    {
        var route = await _routes.GetRouteByIdAsync(id, ct);
        return Ok(route);
    }

    [HttpPost]
    [RequirePermission(PermissionKeys.ManageRoutes)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> CreateRoute([FromBody] SaveRouteRequest request, CancellationToken ct)
    {
        var route = await _routes.CreateRouteAsync(request, ct);
        return CreatedAtAction(nameof(GetRoute), new { id = route.RouteId }, route);
    }

    [HttpPut("{id:int}")]
    [RequirePermission(PermissionKeys.ManageRoutes)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> UpdateRoute(int id, [FromBody] SaveRouteRequest request, CancellationToken ct)
    {
        var route = await _routes.UpdateRouteAsync(id, request, ct);
        return Ok(route);
    }

    [HttpDelete("{id:int}")]
    [RequirePermission(PermissionKeys.ManageRoutes)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteRoute(int id, CancellationToken ct)
    {
        await _routes.DeleteRouteAsync(id, _currentUser.UserId, ct);
        return NoContent();
    }
}
