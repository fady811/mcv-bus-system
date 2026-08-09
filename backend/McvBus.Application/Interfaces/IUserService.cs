using McvBus.Application.Common;
using McvBus.Application.DTOs.Users;

namespace McvBus.Application.Interfaces;

public interface IUserService
{
    Task<PagedResult<UserSummaryDto>> GetUsersAsync(UserListQuery query, CancellationToken ct = default);
    Task<UserDetailDto> GetUserByIdAsync(int userId, CancellationToken ct = default);
    Task<UserDetailDto> CreateUserAsync(CreateUserRequest request, int createdByUserId, CancellationToken ct = default);
    Task<UserDetailDto> UpdateUserAsync(int userId, UpdateUserRequest request, string rowVersion, CancellationToken ct = default);
    Task DeleteUserAsync(int userId, int deletedByUserId, CancellationToken ct = default);
    Task UpdateFcmTokenAsync(int userId, string fcmToken, CancellationToken ct = default);
    Task<IReadOnlyList<UserRouteAssignmentDto>> GetUserRoutesAsync(int userId, CancellationToken ct = default);
    Task<IReadOnlyList<UserRouteAssignmentDto>> UpdateUserRoutesAsync(int userId, UpdateUserRoutesRequest request, int updatedByUserId, CancellationToken ct = default);
}
