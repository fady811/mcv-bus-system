namespace McvBus.Application.DTOs.Users;

public record RouteAssignmentItem(int RouteId, int StopId);

public record UpdateUserRoutesRequest(IReadOnlyList<RouteAssignmentItem> Assignments);

public record UserRouteAssignmentDto(int RouteId, int StopId, bool AssignedByAdmin, DateTime CreatedAt);
