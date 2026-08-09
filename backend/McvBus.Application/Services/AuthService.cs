using McvBus.Application.Common;
using McvBus.Application.DTOs.Auth;
using McvBus.Application.Interfaces;
using McvBus.Application.Options;
using McvBus.Domain.Entities;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace McvBus.Application.Services;

public class AuthService : IAuthService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly ITokenService _tokens;
    private readonly IMemoryCache _cache;
    private readonly JwtOptions _jwtOpts;

    public AuthService(
        AppDbContext db,
        IPasswordHasher hasher,
        ITokenService tokens,
        IMemoryCache cache,
        IOptions<JwtOptions> jwtOpts)
    {
        _db = db;
        _hasher = hasher;
        _tokens = tokens;
        _cache = cache;
        _jwtOpts = jwtOpts.Value;
    }

    public async Task<LoginResponse> LoginAsync(LoginRequest request, string? ipAddress, CancellationToken ct = default)
    {
        EnforceLoginRateLimit(request.EmployeeNumber);

        var user = await _db.Users
            .IgnoreQueryFilters()
            .Include(u => u.Role)
            .Include(u => u.AdminPermissions)
                .ThenInclude(ap => ap.Permission)
            .FirstOrDefaultAsync(u => u.EmployeeNumber == request.EmployeeNumber, ct);

        if (user is null || !_hasher.Verify(request.Password, user.PasswordHash))
        {
            RecordFailedAttempt(request.EmployeeNumber);
            throw new Common.ValidationException(new Dictionary<string, string[]>
            {
                ["credentials"] = [ErrorCodes.InvalidCredentials]
            });
        }

        if (user.DeletedAt is not null || !user.IsActive)
            throw new ForbiddenException(ErrorCodes.AccountDeactivated);

        ClearFailedAttempts(request.EmployeeNumber);

        // Update last login + FCM token
        user.LastLoginAt = DateTime.UtcNow;
        if (request.FcmToken is not null)
            user.FcmToken = request.FcmToken;
        user.UpdatedAt = DateTime.UtcNow;

        var permissions = user.AdminPermissions.Select(ap => ap.Permission.PermissionKey).ToList();
        var accessToken = _tokens.GenerateAccessToken(user, permissions);
        var rawRefresh = _tokens.GenerateRefreshToken();

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.UserId,
            TokenHash = _tokens.HashRefreshToken(rawRefresh),
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtOpts.RefreshTokenDays),
            DeviceInfo = request.DeviceInfo,
        });

        await _db.SaveChangesAsync(ct);

        return new LoginResponse(
            AccessToken: accessToken,
            RefreshToken: rawRefresh,
            ExpiresIn: _jwtOpts.AccessTokenMinutes * 60,
            User: MapUser(user, permissions));
    }

    public async Task<LoginResponse> RefreshAsync(string rawRefreshToken, CancellationToken ct = default)
    {
        var hash = _tokens.HashRefreshToken(rawRefreshToken);

        var stored = await _db.RefreshTokens
            .IgnoreQueryFilters()
            .Include(rt => rt.User)
                .ThenInclude(u => u.Role)
            .Include(rt => rt.User)
                .ThenInclude(u => u.AdminPermissions)
                    .ThenInclude(ap => ap.Permission)
            .FirstOrDefaultAsync(rt => rt.TokenHash == hash, ct);

        if (stored is null)
            throw new UnauthorizedException();

        // Reuse detection: token already consumed → revoke entire family
        if (stored.IsConsumed)
        {
            await RevokeAllUserTokensAsync(stored.UserId, ct);
            throw new UnauthorizedException();
        }

        if (!stored.IsActive)
            throw new UnauthorizedException();

        var user = stored.User;
        if (user.DeletedAt is not null || !user.IsActive)
            throw new ForbiddenException(ErrorCodes.AccountDeactivated);

        // Rotate: revoke the old, issue a new one
        stored.RevokedAt = DateTime.UtcNow;

        var rawNew = _tokens.GenerateRefreshToken();
        var newToken = new RefreshToken
        {
            UserId = user.UserId,
            TokenHash = _tokens.HashRefreshToken(rawNew),
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtOpts.RefreshTokenDays),
            DeviceInfo = stored.DeviceInfo,
        };
        _db.RefreshTokens.Add(newToken);
        await _db.SaveChangesAsync(ct);

        // Link old → new for family tracking
        stored.ReplacedByTokenId = newToken.Id;
        await _db.SaveChangesAsync(ct);

        var permissions = user.AdminPermissions.Select(ap => ap.Permission.PermissionKey).ToList();
        var accessToken = _tokens.GenerateAccessToken(user, permissions);

        return new LoginResponse(
            AccessToken: accessToken,
            RefreshToken: rawNew,
            ExpiresIn: _jwtOpts.AccessTokenMinutes * 60,
            User: MapUser(user, permissions));
    }

    public async Task LogoutAsync(int userId, string rawRefreshToken, CancellationToken ct = default)
    {
        var hash = _tokens.HashRefreshToken(rawRefreshToken);
        var token = await _db.RefreshTokens
            .FirstOrDefaultAsync(rt => rt.UserId == userId && rt.TokenHash == hash, ct);

        if (token is not null)
            token.RevokedAt = DateTime.UtcNow;

        // Clear FCM token for the device
        var user = await _db.Users.FindAsync([userId], ct);
        if (user is not null)
        {
            user.FcmToken = null;
            user.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync(ct);
    }

    public async Task ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken ct = default)
    {
        var user = await _db.Users.FindAsync([userId], ct)
            ?? throw new NotFoundException("User", userId);

        if (!_hasher.Verify(request.CurrentPassword, user.PasswordHash))
            throw new Common.ValidationException(new Dictionary<string, string[]>
            {
                ["currentPassword"] = ["Current password is incorrect."]
            });

        user.PasswordHash = _hasher.Hash(request.NewPassword);
        user.UpdatedAt = DateTime.UtcNow;

        // Revoke all other refresh tokens
        var otherTokens = await _db.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAt == null)
            .ToListAsync(ct);
        var now = DateTime.UtcNow;
        foreach (var t in otherTokens)
            t.RevokedAt = now;

        await _db.SaveChangesAsync(ct);
    }

    public async Task<UserDto> GetMeAsync(int userId, CancellationToken ct = default)
    {
        var user = await _db.Users
            .Include(u => u.Role)
            .Include(u => u.AdminPermissions).ThenInclude(ap => ap.Permission)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct)
            ?? throw new NotFoundException("User", userId);

        var permissions = user.AdminPermissions.Select(ap => ap.Permission.PermissionKey).ToList();
        return MapUser(user, permissions);
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private static UserDto MapUser(User user, List<string> permissions) =>
        new(user.UserId, user.FullName, user.EmployeeNumber,
            user.Role.RoleName, permissions, user.DefaultStopId, user.CanSelectOwnRoute);

    private async Task RevokeAllUserTokensAsync(int userId, CancellationToken ct)
    {
        var tokens = await _db.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAt == null)
            .ToListAsync(ct);
        var now = DateTime.UtcNow;
        foreach (var t in tokens)
            t.RevokedAt = now;
        await _db.SaveChangesAsync(ct);
    }

    // ── in-memory rate limiting (5 failures per employee number per 15 min) ──

    private void EnforceLoginRateLimit(string employeeNumber)
    {
        var key = $"login:fail:{employeeNumber}";
        if (_cache.TryGetValue(key, out int count) && count >= 5)
            throw new TooManyRequestsException();
    }

    private void RecordFailedAttempt(string employeeNumber)
    {
        var key = $"login:fail:{employeeNumber}";
        _cache.TryGetValue(key, out int count);
        _cache.Set(key, count + 1, TimeSpan.FromMinutes(15));
    }

    private void ClearFailedAttempts(string employeeNumber) =>
        _cache.Remove($"login:fail:{employeeNumber}");
}
