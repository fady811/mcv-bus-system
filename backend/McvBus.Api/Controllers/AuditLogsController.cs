using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Reports;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/audit-logs")]
[Authorize]
public class AuditLogsController : ControllerBase
{
    private readonly IReportService _reports;

    public AuditLogsController(IReportService reports) => _reports = reports;

    [HttpGet]
    [RequirePermission(PermissionKeys.ViewAuditLogs)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAuditLogs([FromQuery] AuditLogQuery query, CancellationToken ct)
    {
        var result = await _reports.GetAuditLogsAsync(query, ct);
        return Ok(result);
    }
}
