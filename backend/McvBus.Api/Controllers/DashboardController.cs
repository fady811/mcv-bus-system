using McvBus.Api.Authorization;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/dashboard")]
[Authorize]
public class DashboardController : ControllerBase
{
    private readonly IReportService _reports;

    public DashboardController(IReportService reports) => _reports = reports;

    [HttpGet("summary")]
    [RequirePermission(PermissionKeys.ViewLiveMap)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSummary(CancellationToken ct)
    {
        var result = await _reports.GetDashboardSummaryAsync(ct);
        return Ok(result);
    }

    [HttpGet("alerts")]
    [RequirePermission(PermissionKeys.ViewLiveMap)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAlerts(CancellationToken ct)
    {
        var result = await _reports.GetDashboardAlertsAsync(ct);
        return Ok(result);
    }
}
