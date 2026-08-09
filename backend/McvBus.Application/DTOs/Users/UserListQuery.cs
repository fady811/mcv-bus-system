namespace McvBus.Application.DTOs.Users;

public record UserListQuery(
    string? Role,
    string? Search,
    bool? IsActive,
    int? RouteId,
    int Page = 1,
    int PageSize = 25,
    string SortBy = "fullName",
    string SortDir = "asc"
);
