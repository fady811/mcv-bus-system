using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Ratings;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/drivers")]
[Authorize]
public class DriversController : ControllerBase
{
    private readonly IRatingAttendanceService _ratings;

    public DriversController(IRatingAttendanceService ratings) => _ratings = ratings;

    [HttpGet("{id:int}/rating-summary")]
    [RequirePermission(PermissionKeys.ViewReports)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetDriverRatingSummary(
        int id,
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken ct)
    {
        var result = await _ratings.GetDriverRatingSummaryAsync(id, from, to, ct);
        return Ok(result);
    }
}
