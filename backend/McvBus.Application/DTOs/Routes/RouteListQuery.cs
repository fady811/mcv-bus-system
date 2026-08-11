namespace McvBus.Application.DTOs.Routes;

public record RouteListQuery(
    byte? Direction,
    bool? IsActive,
    string? Search,
    int Page = 1,
    int PageSize = 25
);
