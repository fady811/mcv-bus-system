using McvBus.Application.DTOs.Locations;

namespace McvBus.Application.Interfaces;

public interface ITripLocationService
{
    Task<LocationBatchResponse> IngestBatchAsync(int tripId, LocationBatchRequest request, int driverId, CancellationToken ct);
    Task<IReadOnlyList<TripLocationDto>> GetLocationsAsync(int tripId, DateTime? from, DateTime? to, bool simplify, CancellationToken ct);
    Task<TripLocationDto?> GetLatestLocationAsync(int tripId, CancellationToken ct);
    Task<IReadOnlyList<LiveTripDto>> GetLiveTrackingAsync(CancellationToken ct);
}
