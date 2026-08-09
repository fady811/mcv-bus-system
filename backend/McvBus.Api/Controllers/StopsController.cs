using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Stops;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/stops")]
[Authorize]
public class StopsController : ControllerBase
{
    private readonly IStopService _stops;
    private readonly ICurrentUserService _currentUser;

    public StopsController(IStopService stops, ICurrentUserService currentUser)
    {
        _stops = stops;
        _currentUser = currentUser;
    }

    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetStops([FromQuery] StopListQuery query, CancellationToken ct)
    {
        var result = await _stops.GetStopsAsync(query, ct);
        return Ok(result);
    }

    [HttpPost]
    [RequirePermission(PermissionKeys.ManageRoutes)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> CreateStop([FromBody] SaveStopRequest request, CancellationToken ct)
    {
        var stop = await _stops.CreateStopAsync(request, ct);
        return CreatedAtAction(nameof(GetStop), new { id = stop.StopId }, stop);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetStop(int id, CancellationToken ct)
    {
        var stop = await _stops.GetStopByIdAsync(id, ct);
        return Ok(stop);
    }

    [HttpPut("{id:int}")]
    [RequirePermission(PermissionKeys.ManageRoutes)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> UpdateStop(int id, [FromBody] SaveStopRequest request, CancellationToken ct)
    {
        var stop = await _stops.UpdateStopAsync(id, request, ct);
        return Ok(stop);
    }

    [HttpDelete("{id:int}")]
    [RequirePermission(PermissionKeys.ManageRoutes)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteStop(int id, CancellationToken ct)
    {
        await _stops.DeleteStopAsync(id, _currentUser.UserId, ct);
        return NoContent();
    }
}
