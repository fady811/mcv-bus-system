using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Buses;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/buses")]
[Authorize]
public class BusesController : ControllerBase
{
    private readonly IBusService _buses;
    private readonly ICurrentUserService _currentUser;

    public BusesController(IBusService buses, ICurrentUserService currentUser)
    {
        _buses = buses;
        _currentUser = currentUser;
    }

    [HttpGet]
    [RequirePermission(PermissionKeys.ManageBuses)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBuses([FromQuery] BusListQuery query, CancellationToken ct)
    {
        var result = await _buses.GetBusesAsync(query, ct);
        return Ok(result);
    }

    [HttpGet("available")]
    [RequirePermission(PermissionKeys.ScheduleTrips)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAvailableBuses([FromQuery] BusAvailableQuery query, CancellationToken ct)
    {
        var result = await _buses.GetAvailableBusesAsync(query, ct);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    [RequirePermission(PermissionKeys.ManageBuses)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetBus(int id, CancellationToken ct)
    {
        var bus = await _buses.GetBusByIdAsync(id, ct);
        return Ok(bus);
    }

    [HttpPost]
    [RequirePermission(PermissionKeys.ManageBuses)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> CreateBus([FromBody] SaveBusRequest request, CancellationToken ct)
    {
        var bus = await _buses.CreateBusAsync(request, ct);
        return CreatedAtAction(nameof(GetBus), new { id = bus.BusId }, bus);
    }

    [HttpPut("{id:int}")]
    [RequirePermission(PermissionKeys.ManageBuses)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateBus(int id, [FromBody] SaveBusRequest request, CancellationToken ct)
    {
        var bus = await _buses.UpdateBusAsync(id, request, ct);
        return Ok(bus);
    }

    [HttpDelete("{id:int}")]
    [RequirePermission(PermissionKeys.ManageBuses)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteBus(int id, CancellationToken ct)
    {
        await _buses.DeleteBusAsync(id, _currentUser.UserId, ct);
        return NoContent();
    }

    [HttpPatch("{id:int}/status")]
    [RequirePermission(PermissionKeys.ManageBuses)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> PatchStatus(int id, [FromBody] PatchBusStatusRequest request, CancellationToken ct)
    {
        var bus = await _buses.PatchBusStatusAsync(id, request, ct);
        return Ok(bus);
    }
}
