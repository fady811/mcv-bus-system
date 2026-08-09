using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Incidents;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Authorize]
public class IncidentsController : ControllerBase
{
    private readonly IIncidentService _incidents;
    private readonly ICurrentUserService _currentUser;

    public IncidentsController(IIncidentService incidents, ICurrentUserService currentUser)
    {
        _incidents = incidents;
        _currentUser = currentUser;
    }

    // Driver reports an incident on their own trip.
    [HttpPost("api/v1/trips/{tripId:int}/incidents")]
    [Authorize(Policy = "Role:Driver")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> ReportIncident(int tripId, [FromBody] ReportIncidentRequest request, CancellationToken ct)
    {
        var result = await _incidents.ReportIncidentAsync(tripId, request, _currentUser.UserId, ct);
        return CreatedAtAction(nameof(GetIncident), new { id = result.IncidentId }, result);
    }

    [HttpGet("api/v1/incidents")]
    [RequirePermission(PermissionKeys.HandleIncidents)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetIncidents([FromQuery] IncidentListQuery query, CancellationToken ct)
    {
        var result = await _incidents.GetIncidentsAsync(query, ct);
        return Ok(result);
    }

    [HttpGet("api/v1/incidents/{id:int}")]
    [RequirePermission(PermissionKeys.HandleIncidents)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetIncident(int id, CancellationToken ct)
    {
        var result = await _incidents.GetIncidentAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("api/v1/incidents/{id:int}/resolve")]
    [RequirePermission(PermissionKeys.HandleIncidents)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> ResolveIncident(int id, [FromBody] ResolveIncidentRequest request, CancellationToken ct)
    {
        var result = await _incidents.ResolveIncidentAsync(id, request, _currentUser.UserId, ct);
        return Ok(result);
    }
}
