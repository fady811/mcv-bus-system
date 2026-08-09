using McvBus.Domain.Entities;

namespace McvBus.Application.Interfaces;

public interface ITripSchedulingService
{
    TimeSpan CalculateExpectedDuration(Route route);
    Task<int?> GetConflictingTripForDriverAsync(int driverId, DateTime start, DateTime end, int? excludeTripId, CancellationToken ct);
    Task<int?> GetConflictingTripForBusAsync(int busId, DateTime start, DateTime end, int? excludeTripId, CancellationToken ct);
}
