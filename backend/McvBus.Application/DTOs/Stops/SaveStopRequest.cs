namespace McvBus.Application.DTOs.Stops;

public record SaveStopRequest(
    string StopName,
    decimal Latitude,
    decimal Longitude,
    int GeofenceRadius
);
