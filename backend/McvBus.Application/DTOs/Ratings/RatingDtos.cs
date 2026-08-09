using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Ratings;

public record SubmitRatingRequest(byte TripRating, byte DriverRating, string? Comment);

public record RatingCommentDto(int UserId, byte TripRating, byte DriverRating, string? Comment, DateTime CreatedAt);

public record TripRatingsDto(
    double AverageTripRating,
    double AverageDriverRating,
    int TotalRatings,
    IReadOnlyList<RatingCommentDto> Comments
);

public record DriverRatingSummaryDto(
    double AverageDriverRating,
    int TotalRatings,
    IReadOnlyDictionary<string, int> Distribution
);

public record AttendanceRecordDto(int UserId, string UserName, AttendanceStatus Status);

public record AttendanceUpdateRecord(int UserId, AttendanceStatus Status);

public record UpdateAttendanceRequest(IReadOnlyList<AttendanceUpdateRecord> Records);
