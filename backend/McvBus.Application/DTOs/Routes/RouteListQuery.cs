namespace McvBus.Application.DTOs.Routes;

public record RouteListQuery(byte? Direction, bool? IsActive, string? Search);
