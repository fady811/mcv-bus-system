using McvBus.Api.Authorization;
using McvBus.Application.DTOs.Requests;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace McvBus.Api.Controllers;

[ApiController]
[Route("api/v1/requests")]
[Authorize]
public class RequestsController : ControllerBase
{
    private readonly IRequestService _requests;
    private readonly ICurrentUserService _currentUser;

    public RequestsController(IRequestService requests, ICurrentUserService currentUser)
    {
        _requests = requests;
        _currentUser = currentUser;
    }

    // Employee submits a request.
    [HttpPost]
    [Authorize(Policy = "Role:Employee")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Submit([FromBody] SubmitRequestRequest request, CancellationToken ct)
    {
        var result = await _requests.SubmitRequestAsync(request, _currentUser.UserId, ct);
        return CreatedAtAction(nameof(GetMy), null, result);
    }

    // Employee views own request history.
    // Declared before /{id} to prevent routing ambiguity.
    [HttpGet("my")]
    [Authorize(Policy = "Role:Employee")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMy([FromQuery] RequestMyQuery query, CancellationToken ct)
    {
        var result = await _requests.GetMyRequestsAsync(_currentUser.UserId, query, ct);
        return Ok(result);
    }

    // Employee withdraws own pending request.
    [HttpDelete("{id:int}")]
    [Authorize(Policy = "Role:Employee")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Withdraw(int id, CancellationToken ct)
    {
        await _requests.WithdrawRequestAsync(id, _currentUser.UserId, ct);
        return NoContent();
    }

    // Admin queue — oldest pending first.
    [HttpGet]
    [RequirePermission(PermissionKeys.ApproveRequests)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAdminQueue([FromQuery] RequestListQuery query, CancellationToken ct)
    {
        var result = await _requests.GetAdminQueueAsync(query, ct);
        return Ok(result);
    }

    // Badge counter for the admin dashboard.
    [HttpGet("pending-count")]
    [RequirePermission(PermissionKeys.ApproveRequests)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPendingCount(CancellationToken ct)
    {
        var count = await _requests.GetPendingCountAsync(ct);
        return Ok(new PendingCountDto(count));
    }

    [HttpPost("{id:int}/approve")]
    [RequirePermission(PermissionKeys.ApproveRequests)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Approve(int id, [FromBody] ReviewRequestRequest request, CancellationToken ct)
    {
        var ifMatch = Request.Headers["If-Match"].FirstOrDefault();
        var result = await _requests.ApproveRequestAsync(id, request, ifMatch, _currentUser.UserId, ct);
        return Ok(result);
    }

    [HttpPost("{id:int}/reject")]
    [RequirePermission(PermissionKeys.ApproveRequests)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Reject(int id, [FromBody] ReviewRequestRequest request, CancellationToken ct)
    {
        var ifMatch = Request.Headers["If-Match"].FirstOrDefault();
        var result = await _requests.RejectRequestAsync(id, request, ifMatch, _currentUser.UserId, ct);
        return Ok(result);
    }

    [HttpPost("bulk-review")]
    [RequirePermission(PermissionKeys.ApproveRequests)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status207MultiStatus)]
    public async Task<IActionResult> BulkReview([FromBody] BulkReviewRequest request, CancellationToken ct)
    {
        var result = await _requests.BulkReviewAsync(request, _currentUser.UserId, ct);
        var hasFailures = result.Items.Any(i => !i.Success);
        return StatusCode(hasFailures ? StatusCodes.Status207MultiStatus : StatusCodes.Status200OK, result);
    }
}
