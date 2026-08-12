using McvBus.Application.Common;
using McvBus.Application.DTOs.Trips;

namespace McvBus.Application.Interfaces;

public interface ITripService
{
    Task<PagedResult<TripSummaryDto>> GetTripsAsync(TripListQuery query, CancellationToken ct);
    Task<TripDetailDto> GetTripByIdAsync(int tripId, CancellationToken ct);
    Task<IReadOnlyList<TripSummaryDto>> GetMyTripsAsync(int driverId, DateOnly from, DateOnly to, CancellationToken ct);
    Task<IReadOnlyList<TripSummaryDto>> GetMyTripsForEmployeeAsync(int userId, DateOnly from, DateOnly to, CancellationToken ct);
    Task<TripActiveDto?> GetActiveTripForEmployeeAsync(int userId, CancellationToken ct);
    Task<IReadOnlyList<TripSummaryDto>> GetStaleTripsAsync(CancellationToken ct);
    Task<TripDetailDto> CreateTripAsync(CreateTripRequest request, CancellationToken ct);
    Task<BulkCreateResult> BulkCreateTripsAsync(BulkCreateTripRequest request, CancellationToken ct);
    Task<TripDetailDto> UpdateTripAsync(int tripId, UpdateTripRequest request, byte[] rowVersion, CancellationToken ct);
    Task CancelTripAsync(int tripId, byte[] rowVersion, int cancelledByUserId, CancellationToken ct);
    Task<TripStartedDto> StartTripAsync(int tripId, StartTripRequest request, int startedByUserId, string? idempotencyKey, CancellationToken ct);
    Task<TripDetailDto> EndTripAsync(int tripId, EndTripRequest request, int endedByUserId, CancellationToken ct);
    Task<TripDetailDto> ReplaceTripAsync(int tripId, ReplaceTripRequest request, CancellationToken ct);
    Task<TripDetailDto> ForceEndTripAsync(int tripId, ForceEndTripRequest request, int endedByUserId, CancellationToken ct);
}
