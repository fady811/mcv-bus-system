using McvBus.Application.DTOs.Reports;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/settings")]
[Authorize]
public class SettingsController : ControllerBase
{
    private readonly IReportService _reports;
    private readonly ICurrentUserService _currentUser;

    public SettingsController(IReportService reports, ICurrentUserService currentUser)
    {
        _reports = reports;
        _currentUser = currentUser;
    }

    [HttpGet]
    [Authorize(Policy = "Role:SuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSettings(CancellationToken ct)
    {
        var result = await _reports.GetSettingsAsync(ct);
        return Ok(result);
    }

    [HttpPut]
    [Authorize(Policy = "Role:SuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdateSettingsRequest request, CancellationToken ct)
    {
        await _reports.UpdateSettingsAsync(request, _currentUser.UserId, ct);
        var updated = await _reports.GetSettingsAsync(ct);
        return Ok(updated);
    }
}
