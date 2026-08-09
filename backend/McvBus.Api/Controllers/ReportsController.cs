using System.Text;
using System.Text.Json;
using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Reports;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/reports")]
[Authorize]
public class ReportsController : ControllerBase
{
    private readonly IReportService _reports;

    public ReportsController(IReportService reports) => _reports = reports;

    [HttpGet("punctuality")]
    [RequirePermission(PermissionKeys.ViewReports)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPunctuality([FromQuery] string? format, CancellationToken ct)
    {
        var result = await _reports.GetPunctualityAsync(ct);
        return format?.ToLower() == "csv" ? CsvResult(ToCsv(result.ByRoute)) : Ok(result);
    }

    [HttpGet("drivers/{id:int}")]
    [RequirePermission(PermissionKeys.ViewReports)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetDriverReport(int id, CancellationToken ct)
    {
        var result = await _reports.GetDriverReportAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("routes/{id:int}")]
    [RequirePermission(PermissionKeys.ViewReports)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetRouteReport(int id, [FromQuery] string? format, CancellationToken ct)
    {
        var result = await _reports.GetRouteReportAsync(id, ct);
        return format?.ToLower() == "csv" ? CsvResult(ToCsv(result.ByStop)) : Ok(result);
    }

    [HttpGet("attendance")]
    [RequirePermission(PermissionKeys.ViewReports)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAttendance([FromQuery] AttendanceReportQuery query, [FromQuery] string? format, CancellationToken ct)
    {
        var result = await _reports.GetAttendanceReportAsync(query, ct);
        return format?.ToLower() == "csv" ? CsvResult(ToCsv(result.Groups)) : Ok(result);
    }

    [HttpGet("incidents")]
    [RequirePermission(PermissionKeys.ViewReports)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetIncidents([FromQuery] string? format, CancellationToken ct)
    {
        var result = await _reports.GetIncidentsReportAsync(ct);
        return format?.ToLower() == "csv" ? CsvResult(ToCsv(result.ByType)) : Ok(result);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private static FileContentResult CsvResult(string csv) =>
        new(Encoding.UTF8.GetBytes(csv), "text/csv") { FileDownloadName = "report.csv" };

    private static string ToCsv<T>(IReadOnlyList<T> rows)
    {
        if (rows.Count == 0) return string.Empty;
        var props = typeof(T).GetProperties();
        var sb = new StringBuilder();
        sb.AppendLine(string.Join(",", props.Select(p => p.Name)));
        foreach (var row in rows)
            sb.AppendLine(string.Join(",", props.Select(p => p.GetValue(row))));
        return sb.ToString();
    }
}
