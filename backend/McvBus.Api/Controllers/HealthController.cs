using McvBus.Api.Authorization;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/health")]
public class HealthController : ControllerBase
{
    private readonly IJobExecutionLog _jobLog;

    public HealthController(IJobExecutionLog jobLog) => _jobLog = jobLog;

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public IActionResult Liveness() =>
        Ok(new { status = "healthy", timestamp = DateTime.UtcNow });

    [HttpGet("jobs")]
    [Authorize]
    [RequirePermission(PermissionKeys.ViewReports)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public IActionResult GetJobHistory() => Ok(_jobLog.GetAll());
}
