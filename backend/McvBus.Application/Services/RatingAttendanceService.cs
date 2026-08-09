using McvBus.Application.Common;
using McvBus.Application.DTOs.Ratings;
using McvBus.Application.Interfaces;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class RatingAttendanceService : IRatingAttendanceService
{
    private readonly AppDbContext _db;

    public RatingAttendanceService(AppDbContext db) => _db = db;

    public async Task SubmitRatingAsync(int tripId, SubmitRatingRequest request, int userId, CancellationToken ct)
    {
        var trip = await _db.Trips.FindAsync([tripId], ct)
            ?? throw new NotFoundException("Trip", tripId);

        if (trip.Status != TripStatus.Completed)
            throw new ConflictException("Ratings can only be submitted for completed trips.");

        if (!trip.ActualEnd.HasValue || DateTime.UtcNow > trip.ActualEnd.Value.AddHours(48))
            throw new ConflictException("The 48-hour rating window has closed.");

        // Employee must have attended (Present status).
        var attendance = await _db.TripAttendances
            .FirstOrDefaultAsync(a => a.TripId == tripId && a.UserId == userId, ct);
        if (attendance?.Status != AttendanceStatus.Present)
            throw new ConflictException("Only employees marked Present can submit a rating.");

        var duplicate = await _db.TripRatings.AnyAsync(r => r.TripId == tripId && r.UserId == userId, ct);
        if (duplicate)
            throw new ConflictException("You have already rated this trip.", ErrorCodes.AlreadyRated);

        _db.TripRatings.Add(new TripRating
        {
            TripId = tripId,
            UserId = userId,
            TripRatingValue = request.TripRating,
            DriverRatingValue = request.DriverRating,
            Comment = request.Comment,
            CreatedAt = DateTime.UtcNow,
        });
        await _db.SaveChangesAsync(ct);
    }

    public async Task<TripRatingsDto> GetTripRatingsAsync(int tripId, CancellationToken ct)
    {
        if (!await _db.Trips.AnyAsync(t => t.TripId == tripId, ct))
            throw new NotFoundException("Trip", tripId);

        var ratings = await _db.TripRatings
            .Where(r => r.TripId == tripId)
            .Select(r => new RatingCommentDto(
                r.UserId, r.TripRatingValue, r.DriverRatingValue, r.Comment, r.CreatedAt))
            .ToListAsync(ct);

        if (ratings.Count == 0)
            return new TripRatingsDto(0, 0, 0, []);

        return new TripRatingsDto(
            ratings.Average(r => r.TripRating),
            ratings.Average(r => r.DriverRating),
            ratings.Count,
            ratings
        );
    }

    public async Task<DriverRatingSummaryDto> GetDriverRatingSummaryAsync(
        int driverId, DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        if (!await _db.Users.AnyAsync(u => u.UserId == driverId, ct))
            throw new NotFoundException("User", driverId);

        var q = _db.TripRatings
            .Where(r => r.Trip.DriverId == driverId);

        if (from.HasValue) q = q.Where(r => DateOnly.FromDateTime(r.CreatedAt) >= from.Value);
        if (to.HasValue)   q = q.Where(r => DateOnly.FromDateTime(r.CreatedAt) <= to.Value);

        var ratings = await q.Select(r => r.DriverRatingValue).ToListAsync(ct);

        if (ratings.Count == 0)
            return new DriverRatingSummaryDto(0, 0, new Dictionary<string, int>());

        var distribution = ratings
            .GroupBy(v => v)
            .ToDictionary(g => g.Key.ToString(), g => g.Count());

        return new DriverRatingSummaryDto(
            ratings.Average(v => (double)v),
            ratings.Count,
            distribution
        );
    }

    public async Task<IReadOnlyList<AttendanceRecordDto>> GetTripAttendanceAsync(int tripId, CancellationToken ct)
    {
        if (!await _db.Trips.AnyAsync(t => t.TripId == tripId, ct))
            throw new NotFoundException("Trip", tripId);

        return await _db.TripAttendances
            .Where(a => a.TripId == tripId)
            .Select(a => new AttendanceRecordDto(a.UserId, a.User.FullName, a.Status))
            .ToListAsync(ct);
    }

    public async Task UpdateAttendanceAsync(
        int tripId, UpdateAttendanceRequest request, int actingUserId, bool isDriver, CancellationToken ct)
    {
        var trip = await _db.Trips.FindAsync([tripId], ct)
            ?? throw new NotFoundException("Trip", tripId);

        // Hard Rule 5: driver may only update attendance for their own trip.
        if (isDriver && trip.DriverId != actingUserId)
            throw new ForbiddenException("You can only update attendance for your own trip.");

        var existingMap = await _db.TripAttendances
            .Where(a => a.TripId == tripId)
            .ToDictionaryAsync(a => a.UserId, ct);

        foreach (var record in request.Records)
        {
            if (existingMap.TryGetValue(record.UserId, out var existing))
            {
                // NotifiedAbsence must not be overwritten with Absent.
                if (existing.Status == AttendanceStatus.NotifiedAbsence
                    && record.Status == AttendanceStatus.Absent)
                    continue;

                existing.Status = record.Status;
            }
            else
            {
                _db.TripAttendances.Add(new TripAttendance
                {
                    TripId = tripId,
                    UserId = record.UserId,
                    Status = record.Status,
                });
            }
        }

        await _db.SaveChangesAsync(ct);
    }
}
