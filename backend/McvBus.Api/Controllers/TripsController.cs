using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Ratings;
using McvBus.Application.DTOs.Trips;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/trips")]
[Authorize]
public class TripsController : ControllerBase
{
    private readonly ITripService _trips;
    private readonly IRatingAttendanceService _ratings;
    private readonly ICurrentUserService _currentUser;
    private readonly AppDbContext _db;

    public TripsController(ITripService trips, IRatingAttendanceService ratings, ICurrentUserService currentUser, AppDbContext db)
    {
        _trips = trips;
        _ratings = ratings;
        _currentUser = currentUser;
        _db = db;
    }

    [HttpGet]
    [RequirePermission(PermissionKeys.ViewLiveMap)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTrips([FromQuery] TripListQuery query, CancellationToken ct)
    {
        var result = await _trips.GetTripsAsync(query, ct);
        return Ok(result);
    }

    [HttpGet("stale")]
    [RequirePermission(PermissionKeys.ViewLiveMap)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetStaleTrips(CancellationToken ct)
    {
        var result = await _trips.GetStaleTripsAsync(ct);
        return Ok(result);
    }

    // Must be before {id:int} to avoid routing ambiguity
    // Driver → trips they are assigned to drive. Employee → trips on their assigned routes.
    [HttpGet("my")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMyTrips(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken ct)
    {
        if (_currentUser.Role != RoleName.Driver && _currentUser.Role != RoleName.Employee)
            return Forbid();

        var f = from ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var t = to ?? f.AddDays(6);

        var result = _currentUser.Role == RoleName.Driver
            ? await _trips.GetMyTripsAsync(_currentUser.UserId, f, t, ct)
            : await _trips.GetMyTripsForEmployeeAsync(_currentUser.UserId, f, t, ct);
        return Ok(result);
    }

    [HttpGet("active")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetActiveTrip(CancellationToken ct)
    {
        var result = await _trips.GetActiveTripForEmployeeAsync(_currentUser.UserId, ct);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTrip(int id, CancellationToken ct)
    {
        var trip = await _trips.GetTripByIdAsync(id, ct);
        return Ok(trip);
    }

    [HttpPost]
    [RequirePermission(PermissionKeys.ScheduleTrips)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> CreateTrip([FromBody] CreateTripRequest request, CancellationToken ct)
    {
        var trip = await _trips.CreateTripAsync(request, ct);
        return CreatedAtAction(nameof(GetTrip), new { id = trip.TripId }, trip);
    }

    [HttpPost("bulk")]
    [RequirePermission(PermissionKeys.ScheduleTrips)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> BulkCreateTrips([FromBody] BulkCreateTripRequest request, CancellationToken ct)
    {
        var result = await _trips.BulkCreateTripsAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpPut("{id:int}")]
    [RequirePermission(PermissionKeys.ScheduleTrips)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateTrip(int id, [FromBody] UpdateTripRequest request, CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        if (string.IsNullOrEmpty(ifMatch))
            return BadRequest(new { code = "IF_MATCH_REQUIRED", title = "If-Match header is required." });

        byte[] rowVersion;
        try { rowVersion = Convert.FromBase64String(ifMatch.Trim('"')); }
        catch { return BadRequest(new { code = "INVALID_IF_MATCH", title = "If-Match value is not valid base64." }); }

        var trip = await _trips.UpdateTripAsync(id, request, rowVersion, ct);
        return Ok(trip);
    }

    [HttpDelete("{id:int}")]
    [RequirePermission(PermissionKeys.ScheduleTrips)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CancelTrip(int id, CancellationToken ct)
    {
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        if (string.IsNullOrEmpty(ifMatch))
            return BadRequest(new { code = "IF_MATCH_REQUIRED", title = "If-Match header is required." });

        byte[] rowVersion;
        try { rowVersion = Convert.FromBase64String(ifMatch.Trim('"')); }
        catch { return BadRequest(new { code = "INVALID_IF_MATCH", title = "If-Match value is not valid base64." }); }

        await _trips.CancelTripAsync(id, rowVersion, _currentUser.UserId, ct);
        return NoContent();
    }

    [HttpPost("{id:int}/start")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> StartTrip(int id, [FromBody] StartTripRequest request, CancellationToken ct)
    {
        // Hard Rule 5: ownership check separate from permission check.
        // SuperAdmin bypasses every permission check elsewhere in this API
        // (see PermissionAuthorizationHandler) — this hand-rolled check needs
        // the same bypass, or a SuperAdmin with no explicit ScheduleTrips
        // claim gets 403'd here despite [RequirePermission] passing them
        // everywhere else.
        var isSuperAdmin = _currentUser.Role == RoleName.SuperAdmin;
        var hasSchedulePerm = User.HasClaim("perm", PermissionKeys.ScheduleTrips);
        var isDriver = _currentUser.Role == RoleName.Driver;
        if (!isSuperAdmin && !hasSchedulePerm && !isDriver)
            return Forbid();

        var idempotencyKey = Request.Headers["Idempotency-Key"].FirstOrDefault();
        var result = await _trips.StartTripAsync(id, request, _currentUser.UserId, idempotencyKey, ct);
        return Ok(result);
    }

    [HttpPost("{id:int}/end")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> EndTrip(int id, [FromBody] EndTripRequest request, CancellationToken ct)
    {
        var isSuperAdmin = _currentUser.Role == RoleName.SuperAdmin;
        var hasSchedulePerm = User.HasClaim("perm", PermissionKeys.ScheduleTrips);
        var isDriver = _currentUser.Role == RoleName.Driver;
        if (!isSuperAdmin && !hasSchedulePerm && !isDriver)
            return Forbid();

        var result = await _trips.EndTripAsync(id, request, _currentUser.UserId, ct);
        return Ok(result);
    }

    [HttpPost("{id:int}/replace")]
    [RequirePermission(PermissionKeys.HandleIncidents)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ReplaceTrip(int id, [FromBody] ReplaceTripRequest request, CancellationToken ct)
    {
        var result = await _trips.ReplaceTripAsync(id, request, ct);
        return CreatedAtAction(nameof(GetTrip), new { id = result.TripId }, result);
    }

    [HttpPost("{id:int}/force-end")]
    [RequirePermission(PermissionKeys.ScheduleTrips)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ForceEndTrip(int id, [FromBody] ForceEndTripRequest request, CancellationToken ct)
    {
        var result = await _trips.ForceEndTripAsync(id, request, _currentUser.UserId, ct);
        return Ok(result);
    }

    // ── Ratings ──────────────────────────────────────────────────────────

    [HttpPost("{id:int}/ratings")]
    [Authorize(Policy = "Role:Employee")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> SubmitRating(int id, [FromBody] SubmitRatingRequest request, CancellationToken ct)
    {
        await _ratings.SubmitRatingAsync(id, request, _currentUser.UserId, ct);
        return NoContent();
    }

    [HttpGet("{id:int}/ratings")]
    [RequirePermission(PermissionKeys.ViewReports)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTripRatings(int id, CancellationToken ct)
    {
        var result = await _ratings.GetTripRatingsAsync(id, ct);
        return Ok(result);
    }

    // ── Attendance ────────────────────────────────────────────────────────

    [HttpGet("{id:int}/attendance")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTripAttendance(int id, CancellationToken ct)
    {
        var isSuperAdmin = _currentUser.Role == RoleName.SuperAdmin;
        var hasViewReports = _currentUser.Permissions.Contains(PermissionKeys.ViewReports);
        var isDriver = _currentUser.Role == RoleName.Driver;
        if (!isSuperAdmin && !hasViewReports && !isDriver)
            return Forbid();

        var result = await _ratings.GetTripAttendanceAsync(id, ct);
        return Ok(result);
    }

    [HttpPut("{id:int}/attendance")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateAttendance(int id, [FromBody] UpdateAttendanceRequest request, CancellationToken ct)
    {
        var isSuperAdmin = _currentUser.Role == RoleName.SuperAdmin;
        var hasSchedulePerm = _currentUser.Permissions.Contains(PermissionKeys.ScheduleTrips);
        var isDriver = _currentUser.Role == RoleName.Driver;
        if (!isSuperAdmin && !hasSchedulePerm && !isDriver)
            return Forbid();

        await _ratings.UpdateAttendanceAsync(id, request, _currentUser.UserId, isDriver, ct);
        return NoContent();
    }

    // ── Heartbeat ─────────────────────────────────────────────────────────────

    [HttpPost("{id:int}/heartbeat")]
    [Authorize(Policy = "Role:Driver")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Heartbeat(int id, CancellationToken ct)
    {
        var monitor = await _db.TripMonitorings.FindAsync([id], ct);
        if (monitor == null)
        {
            // Create the monitoring row if it doesn't exist yet
            var tripExists = await _db.Trips.AnyAsync(t => t.TripId == id, ct);
            if (!tripExists) return NotFound();

            _db.TripMonitorings.Add(new Domain.Entities.TripMonitoring
            {
                TripId = id,
                LastLocationAt = DateTime.UtcNow,
                HeartbeatStatus = HeartbeatStatus.Healthy,
            });
        }
        else
        {
            monitor.LastLocationAt = DateTime.UtcNow;
            if (monitor.HeartbeatStatus == HeartbeatStatus.Stale)
            {
                monitor.HeartbeatStatus = HeartbeatStatus.Healthy;
                monitor.StaleSince = null;
                monitor.AdminNotifiedAt = null;
            }
        }

        await _db.SaveChangesAsync(ct);
        return NoContent();
    }
}
