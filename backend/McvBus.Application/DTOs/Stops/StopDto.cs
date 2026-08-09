namespace McvBus.Application.DTOs.Stops;

public record StopDto(
    int StopId,
    string StopName,
    decimal Latitude,
    decimal Longitude,
    int GeofenceRadius
);
