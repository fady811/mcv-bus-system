using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

/// Maps vw_TripPunctuality (docs/schema.sql). Keyless read-only view — see
/// TripPunctualityViewConfiguration.
public class TripPunctualityView
{
    public int TripId { get; set; }
    public DateOnly TripDate { get; set; }
    public int RouteId { get; set; }
    public string RouteName { get; set; } = string.Empty;
    public int DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;
    public DateTime ScheduledStart { get; set; }
    public DateTime? ActualStart { get; set; }
    public int? StartDelayMinutes { get; set; }
    public bool IsOnTime { get; set; }

    // The view selects t.Status straight from Trips (TINYINT) — must match
    // Trip.Status's type exactly. Declaring this as `int` throws
    // "Unable to cast object of type 'System.Byte' to type 'System.Int32'"
    // at read time (EF's buffered reader calls SqlBuffer.get_Int32() against
    // a byte-typed column) on every query that touches this view, including
    // GET /api/v1/dashboard/summary — i.e. every dashboard page load.
    public TripStatus Status { get; set; }
}
