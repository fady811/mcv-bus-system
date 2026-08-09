using McvBus.Application.Common;
using McvBus.Application.DTOs.Users;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class UserService : IUserService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher _hasher;

    public UserService(AppDbContext db, IPasswordHasher hasher)
    {
        _db = db;
        _hasher = hasher;
    }

    public async Task<PagedResult<UserSummaryDto>> GetUsersAsync(UserListQuery query, CancellationToken ct = default)
    {
        var q = _db.Users
            .Include(u => u.Role)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Role))
            q = q.Where(u => u.Role.RoleName == query.Role);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.ToLower();
            q = q.Where(u => u.FullName.ToLower().Contains(s)
                           || u.EmployeeNumber.ToLower().Contains(s));
        }

        if (query.IsActive.HasValue)
            q = q.Where(u => u.IsActive == query.IsActive.Value);

        if (query.RouteId.HasValue)
            q = q.Where(u => u.EmployeeRoutes.Any(er => er.RouteId == query.RouteId.Value));

        var totalCount = await q.CountAsync(ct);

        q = query.SortBy.ToLower() switch
        {
            "employeenumber" => query.SortDir == "desc"
                ? q.OrderByDescending(u => u.EmployeeNumber)
                : q.OrderBy(u => u.EmployeeNumber),
            "lastloginat" => query.SortDir == "desc"
                ? q.OrderByDescending(u => u.LastLoginAt)
                : q.OrderBy(u => u.LastLoginAt),
            _ => query.SortDir == "desc"
                ? q.OrderByDescending(u => u.FullName)
                : q.OrderBy(u => u.FullName),
        };

        var items = await q
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(u => new UserSummaryDto(
                u.UserId, u.EmployeeNumber, u.FullName, u.PhoneNumber,
                u.Role.RoleName, u.IsActive, u.LastLoginAt))
            .ToListAsync(ct);

        return new PagedResult<UserSummaryDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = query.Page,
            PageSize = query.PageSize,
        };
    }

    public async Task<UserDetailDto> GetUserByIdAsync(int userId, CancellationToken ct = default)
    {
        var user = await LoadUserDetailAsync(userId, ct)
            ?? throw new NotFoundException("User", userId);
        return MapDetail(user);
    }

    public async Task<UserDetailDto> CreateUserAsync(CreateUserRequest request, int createdByUserId, CancellationToken ct = default)
    {
        var duplicate = await _db.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.EmployeeNumber == request.EmployeeNumber, ct);
        if (duplicate)
            throw new ConflictException($"Employee number '{request.EmployeeNumber}' is already in use.");

        var role = await _db.Roles.FirstOrDefaultAsync(r => r.RoleName == request.RoleName, ct)
            ?? throw new ValidationException(new Dictionary<string, string[]>
            {
                ["roleName"] = [$"Role '{request.RoleName}' does not exist."]
            });

        var user = new User
        {
            EmployeeNumber = request.EmployeeNumber,
            FullName = request.FullName,
            PhoneNumber = request.PhoneNumber,
            RoleId = role.RoleId,
            DefaultStopId = request.DefaultStopId,
            CanSelectOwnRoute = request.CanSelectOwnRoute,
            PasswordHash = _hasher.Hash(request.InitialPassword),
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync(ct);

        var created = await LoadUserDetailAsync(user.UserId, ct)!;
        return MapDetail(created!);
    }

    public async Task<UserDetailDto> UpdateUserAsync(int userId, UpdateUserRequest request, string rowVersion, CancellationToken ct = default)
    {
        var user = await _db.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct)
            ?? throw new NotFoundException("User", userId);

        // Optimistic concurrency: compare supplied row version
        var supplied = Convert.FromBase64String(rowVersion);
        if (!user.RowVersion!.SequenceEqual(supplied))
            throw new ConflictException("The user record was modified by another request.", ErrorCodes.RowVersionMismatch);

        var role = await _db.Roles.FirstOrDefaultAsync(r => r.RoleName == request.RoleName, ct)
            ?? throw new ValidationException(new Dictionary<string, string[]>
            {
                ["roleName"] = [$"Role '{request.RoleName}' does not exist."]
            });

        user.FullName = request.FullName;
        user.PhoneNumber = request.PhoneNumber;
        user.RoleId = role.RoleId;
        user.DefaultStopId = request.DefaultStopId;
        user.CanSelectOwnRoute = request.CanSelectOwnRoute;
        user.IsActive = request.IsActive;
        user.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        var updated = await LoadUserDetailAsync(userId, ct)!;
        return MapDetail(updated!);
    }

    public async Task DeleteUserAsync(int userId, int deletedByUserId, CancellationToken ct = default)
    {
        var user = await _db.Users.FindAsync([userId], ct)
            ?? throw new NotFoundException("User", userId);

        // Soft delete
        user.DeletedAt = DateTime.UtcNow;
        user.DeletedBy = deletedByUserId;
        user.IsActive = false;
        user.UpdatedAt = DateTime.UtcNow;

        // Revoke all refresh tokens
        var tokens = await _db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ToListAsync(ct);
        var now = DateTime.UtcNow;
        foreach (var t in tokens)
            t.RevokedAt = now;

        await _db.SaveChangesAsync(ct);
    }

    public async Task UpdateFcmTokenAsync(int userId, string fcmToken, CancellationToken ct = default)
    {
        var user = await _db.Users.FindAsync([userId], ct)
            ?? throw new NotFoundException("User", userId);
        user.FcmToken = fcmToken;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<UserRouteAssignmentDto>> GetUserRoutesAsync(int userId, CancellationToken ct = default)
    {
        var exists = await _db.Users.AnyAsync(u => u.UserId == userId, ct);
        if (!exists) throw new NotFoundException("User", userId);

        return await _db.EmployeeRoutes
            .Where(er => er.UserId == userId)
            .Select(er => new UserRouteAssignmentDto(er.RouteId, er.StopId, er.AssignedByAdmin, er.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<UserRouteAssignmentDto>> UpdateUserRoutesAsync(
        int userId, UpdateUserRoutesRequest request, int updatedByUserId, CancellationToken ct = default)
    {
        var exists = await _db.Users.AnyAsync(u => u.UserId == userId, ct);
        if (!exists) throw new NotFoundException("User", userId);

        var existing = await _db.EmployeeRoutes
            .Where(er => er.UserId == userId)
            .ToListAsync(ct);
        _db.EmployeeRoutes.RemoveRange(existing);

        var now = DateTime.UtcNow;
        foreach (var a in request.Assignments)
        {
            _db.EmployeeRoutes.Add(new EmployeeRoute
            {
                UserId = userId,
                RouteId = a.RouteId,
                StopId = a.StopId,
                AssignedByAdmin = true,
                CreatedAt = now,
            });
        }

        await _db.SaveChangesAsync(ct);

        return request.Assignments
            .Select(a => new UserRouteAssignmentDto(a.RouteId, a.StopId, true, now))
            .ToList();
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private Task<User?> LoadUserDetailAsync(int userId, CancellationToken ct) =>
        _db.Users
            .Include(u => u.Role)
            .Include(u => u.AdminPermissions).ThenInclude(ap => ap.Permission)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct);

    private static UserDetailDto MapDetail(User user)
    {
        var permissions = user.AdminPermissions
            .Select(ap => ap.Permission.PermissionKey)
            .ToList();
        var rowVersion = user.RowVersion is not null
            ? Convert.ToBase64String(user.RowVersion)
            : string.Empty;
        return new UserDetailDto(
            user.UserId, user.EmployeeNumber, user.FullName, user.PhoneNumber,
            user.Role.RoleName, permissions, user.DefaultStopId, user.CanSelectOwnRoute,
            user.IsActive, user.LastLoginAt, user.CreatedAt, rowVersion);
    }
}
