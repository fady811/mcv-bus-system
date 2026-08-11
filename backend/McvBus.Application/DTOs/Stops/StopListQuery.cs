namespace McvBus.Application.DTOs.Stops;

public record StopListQuery(
    string? Search,
    decimal? NearLat,
    decimal? NearLng,
    decimal? RadiusKm,
    int Page = 1,
    int PageSize = 25
);
