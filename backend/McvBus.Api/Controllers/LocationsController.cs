using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Locations;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1")]
[Authorize]
public class LocationsController : ControllerBase
{
    private readonly ITripLocationService _locations;
    private readonly ICurrentUserService _currentUser;

    public LocationsController(ITripLocationService locations, ICurrentUserService currentUser)
    {
        _locations = locations;
        _currentUser = currentUser;
    }

    [HttpPost("trips/{id:int}/locations")]
    [EnableRateLimiting("LocationIngestion")]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> IngestLocations(int id, [FromBody] LocationBatchRequest request, CancellationToken ct)
    {
        var result = await _locations.IngestBatchAsync(id, request, _currentUser.UserId, ct);
        return StatusCode(StatusCodes.Status202Accepted, result);
    }

    [HttpGet("trips/{id:int}/locations")]
    [RequirePermission(PermissionKeys.ViewLiveMap)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLocations(
        int id,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] bool simplify,
        CancellationToken ct)
    {
        var result = await _locations.GetLocationsAsync(id, from, to, simplify, ct);
        return Ok(result);
    }

    [HttpGet("trips/{id:int}/location/latest")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLatestLocation(int id, CancellationToken ct)
    {
        var result = await _locations.GetLatestLocationAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("tracking/live")]
    [RequirePermission(PermissionKeys.ViewLiveMap)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLiveTracking(CancellationToken ct)
    {
        var result = await _locations.GetLiveTrackingAsync(ct);
        return Ok(result);
    }
}
