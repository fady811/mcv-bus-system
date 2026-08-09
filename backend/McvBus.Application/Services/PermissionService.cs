using System.Text.Json;
using McvBus.Application.Common;
using McvBus.Application.DTOs.Permissions;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class PermissionService : IPermissionService
{
    private readonly AppDbContext _db;
    private readonly ICacheService _cache;

    public PermissionService(AppDbContext db, ICacheService cache)
    {
        _db = db;
        _cache = cache;
    }

    public async Task<IReadOnlyList<PermissionDto>> GetPermissionsAsync(CancellationToken ct = default)
    {
        var cached = _cache.Get<IReadOnlyList<PermissionDto>>(CacheKeys.PermissionCatalogue);
        if (cached is not null) return cached;

        var result = await _db.Permissions
            .OrderBy(p => p.PermissionId)
            .Select(p => new PermissionDto(p.PermissionId, p.PermissionKey, p.Description ?? string.Empty))
            .ToListAsync(ct);

        _cache.Set(CacheKeys.PermissionCatalogue, (IReadOnlyList<PermissionDto>)result, CacheKeys.DefaultExpiry);
        return result;
    }

    public async Task<IReadOnlyList<string>> GetUserPermissionsAsync(int userId, CancellationToken ct = default)
    {
        var exists = await _db.Users.AnyAsync(u => u.UserId == userId, ct);
        if (!exists) throw new NotFoundException("User", userId);

        return await _db.AdminPermissions
            .Where(ap => ap.UserId == userId)
            .Select(ap => ap.Permission.PermissionKey)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<string>> UpdateUserPermissionsAsync(
        int targetUserId,
        UpdateUserPermissionsRequest request,
        int grantedByUserId,
        string? ipAddress,
        CancellationToken ct = default)
    {
        var user = await _db.Users
            .Include(u => u.Role)
            .Include(u => u.AdminPermissions).ThenInclude(ap => ap.Permission)
            .FirstOrDefaultAsync(u => u.UserId == targetUserId, ct)
            ?? throw new NotFoundException("User", targetUserId);

        // Only Admin role can hold permissions
        if (user.Role.RoleName != RoleName.Admin)
            throw new ValidationException(new Dictionary<string, string[]>
            {
                ["targetUserId"] = ["Permissions can only be assigned to users with the Admin role."]
            });

        var oldKeys = user.AdminPermissions
            .Select(ap => ap.Permission.PermissionKey)
            .OrderBy(k => k)
            .ToList();

        // Validate all requested keys exist
        var permissions = await _db.Permissions.ToListAsync(ct);
        var permDict = permissions.ToDictionary(p => p.PermissionKey, p => p.PermissionId);

        var invalid = request.PermissionKeys.Where(k => !permDict.ContainsKey(k)).ToList();
        if (invalid.Count > 0)
            throw new ValidationException(new Dictionary<string, string[]>
            {
                ["permissionKeys"] = [$"Unknown permission keys: {string.Join(", ", invalid)}."]
            });

        // Full replacement
        _db.AdminPermissions.RemoveRange(user.AdminPermissions);
        var now = DateTime.UtcNow;
        foreach (var key in request.PermissionKeys.Distinct())
        {
            _db.AdminPermissions.Add(new AdminPermission
            {
                UserId = targetUserId,
                PermissionId = permDict[key],
                GrantedBy = grantedByUserId,
                GrantedAt = now,
            });
        }

        var newKeys = request.PermissionKeys.Distinct().OrderBy(k => k).ToList();

        // Audit log
        _db.AuditLogs.Add(new AuditLog
        {
            UserId = grantedByUserId,
            Action = "UpdatePermissions",
            Entity = "User",
            EntityId = targetUserId.ToString(),
            OldValues = JsonSerializer.Serialize(oldKeys),
            NewValues = JsonSerializer.Serialize(newKeys),
            IpAddress = ipAddress,
            CreatedAt = now,
        });

        await _db.SaveChangesAsync(ct);
        return newKeys;
    }
}
