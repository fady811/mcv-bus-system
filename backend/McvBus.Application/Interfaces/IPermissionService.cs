using McvBus.Application.DTOs.Permissions;

namespace McvBus.Application.Interfaces;

public interface IPermissionService
{
    Task<IReadOnlyList<PermissionDto>> GetPermissionsAsync(CancellationToken ct = default);
    Task<IReadOnlyList<string>> GetUserPermissionsAsync(int userId, CancellationToken ct = default);
    Task<IReadOnlyList<string>> UpdateUserPermissionsAsync(int targetUserId, UpdateUserPermissionsRequest request, int grantedByUserId, string? ipAddress, CancellationToken ct = default);
}
