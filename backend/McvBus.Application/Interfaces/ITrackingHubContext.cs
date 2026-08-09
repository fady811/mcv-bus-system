namespace McvBus.Application.Interfaces;

public interface ITrackingHubContext
{
    Task SendLocationUpdatedAsync(int tripId, LocationUpdatedPayload payload, CancellationToken ct = default);
    Task SendTripStartedAsync(int tripId, TripStartedPayload payload, CancellationToken ct = default);
    Task SendTripEndedAsync(int tripId, TripEndedPayload payload, CancellationToken ct = default);
    Task SendStopArrivedAsync(int tripId, StopArrivedPayload payload, CancellationToken ct = default);
    Task SendEtaUpdatedAsync(int tripId, EtaUpdatedPayload payload, CancellationToken ct = default);
    Task SendDelayAlertAsync(DelayAlertPayload payload, CancellationToken ct = default);
    Task SendIncidentReportedAsync(IncidentReportedPayload payload, CancellationToken ct = default);
    Task SendTripReplacedAsync(int originalTripId, int newTripId, TripReplacedPayload payload, CancellationToken ct = default);
    Task SendRequestSubmittedAsync(RequestSubmittedPayload payload, CancellationToken ct = default);
    Task SendTripStaleAsync(TripStalePayload payload, CancellationToken ct = default);
    Task SendTripAutoClosedAsync(int tripId, TripAutoClosedPayload payload, CancellationToken ct = default);
}

public record LocationUpdatedPayload(
    int TripId, double Latitude, double Longitude,
    double? Speed, double? Heading, DateTime RecordedAt);

public record TripStartedPayload(
    int TripId, int RouteId, DateTime ActualStart, double DelayMinutes);

public record TripEndedPayload(
    int TripId, DateTime ActualEnd, double TotalDelayMinutes);

public record StopArrivedPayload(
    int TripId, int StopId, DateTime ArrivedAt, double DelayMinutes);

public record EtaUpdatedPayload(
    int TripId, int StopId, double EtaMinutes, double Confidence);

public record DelayAlertPayload(
    int TripId, string RouteName, double DelayMinutes, string? CurrentStop);

public record IncidentReportedPayload(
    int IncidentId, int TripId, string Type, int Severity,
    double? Latitude, double? Longitude);

public record TripReplacedPayload(
    int OriginalTripId, int NewTripId, string Reason);

public record RequestSubmittedPayload(
    int RequestId, string EmployeeName, string RequestType);

public record TripStalePayload(
    int TripId, string RouteName, DateTime LastSeenAt, int SilentMinutes);

public record TripAutoClosedPayload(
    int TripId, DateTime ClosedAt, string Reason);
