using McvBus.Application.DTOs.Ratings;

namespace McvBus.Application.Interfaces;

public interface IRatingAttendanceService
{
    Task SubmitRatingAsync(int tripId, SubmitRatingRequest request, int userId, CancellationToken ct);
    Task<TripRatingsDto> GetTripRatingsAsync(int tripId, CancellationToken ct);
    Task<DriverRatingSummaryDto> GetDriverRatingSummaryAsync(int driverId, DateOnly? from, DateOnly? to, CancellationToken ct);
    Task<IReadOnlyList<AttendanceRecordDto>> GetTripAttendanceAsync(int tripId, CancellationToken ct);
    Task UpdateAttendanceAsync(int tripId, UpdateAttendanceRequest request, int actingUserId, bool isDriver, CancellationToken ct);
}
