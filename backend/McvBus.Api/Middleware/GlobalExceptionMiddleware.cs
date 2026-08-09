using System.Net;
using System.Text.Json;
using McvBus.Application.Common;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Api.Middleware;

public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;
    private readonly IHostEnvironment _env;

    public GlobalExceptionMiddleware(RequestDelegate next,
        ILogger<GlobalExceptionMiddleware> logger,
        IHostEnvironment env)
    {
        _next = next;
        _logger = logger;
        _env = env;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleAsync(context, ex);
        }
    }

    private async Task HandleAsync(HttpContext context, Exception ex)
    {        if (ex is ConcurrencyConflictException ccex)
        {
            _logger.LogInformation("Domain exception {ExceptionType} for {Method} {Path}: {Message}", ex.GetType().Name, context.Request.Method, context.Request.Path, ex.Message);
            context.Response.StatusCode = StatusCodes.Status409Conflict;
            context.Response.ContentType = "application/problem+json";
            var ccProblem = new Dictionary<string, object?>
            {
                ["type"]             = "https://httpstatuses.io/409",
                ["title"]            = ccex.Message,
                ["status"]           = 409,
                ["code"]             = ccex.Code,
                ["traceId"]          = context.TraceIdentifier,
                ["lastModifiedBy"]   = (object?)ccex.LastModifiedBy,
                ["lastModifiedAt"]   = ccex.LastModifiedAt,
                ["currentRowVersion"] = ccex.CurrentRowVersion,
                ["fields"]           = ccex.Fields.Select(f => new { f.Field, f.SubmittedValue, f.CurrentValue }),
            };
            await context.Response.WriteAsync(JsonSerializer.Serialize(ccProblem, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }));
            return;
        }

        (HttpStatusCode status, string code, string title, IDictionary<string, string[]>? errors) = ex switch
        {
            NotFoundException e      => (HttpStatusCode.NotFound,            e.Code,                        e.Message,    (IDictionary<string, string[]>?)null),
            ForbiddenException e     => (HttpStatusCode.Forbidden,           e.Code,                        e.Message,    null),
            UnauthorizedException e  => (HttpStatusCode.Unauthorized,        e.Code,                        e.Message,    null),
            TooManyRequestsException e => (HttpStatusCode.TooManyRequests,   "TOO_MANY_REQUESTS",           e.Message,    null),
            ConflictException e      => (HttpStatusCode.Conflict,            e.Code,                        e.Message,    null),
            ValidationException e    => (HttpStatusCode.UnprocessableEntity, e.Code,                        e.Message,    (IDictionary<string, string[]>?)e.Errors),
            DbUpdateConcurrencyException
                                     => (HttpStatusCode.Conflict,            ErrorCodes.RowVersionMismatch,  "The resource was modified by another request.", null),
            _                        => (HttpStatusCode.InternalServerError,  ErrorCodes.InternalError,      _env.IsDevelopment() ? ex.Message : "An unexpected error occurred.", null)
        };

        if (status >= HttpStatusCode.InternalServerError)
        {
            _logger.LogError(ex, "Unhandled exception for {Method} {Path}", context.Request.Method, context.Request.Path);
        }
        else
        {
            _logger.LogInformation("Domain exception {ExceptionType} for {Method} {Path}: {Message}", ex.GetType().Name, context.Request.Method, context.Request.Path, ex.Message);
        }

        context.Response.StatusCode = (int)status;
        context.Response.ContentType = "application/problem+json";

        var problem = new Dictionary<string, object?>
        {
            ["type"]   = $"https://httpstatuses.io/{(int)status}",
            ["title"]  = title,
            ["status"] = (int)status,
            ["code"]   = code,
            ["traceId"] = context.TraceIdentifier,
        };

        if (errors is not null)
            problem["errors"] = errors;

        if (_env.IsDevelopment() && ex is not (NotFoundException or ForbiddenException or UnauthorizedException or TooManyRequestsException or ConflictException or ValidationException))
            problem["detail"] = ex.ToString();

        await context.Response.WriteAsync(JsonSerializer.Serialize(problem, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        }));
    }
}
