using McvBus.Application.Interfaces;
using Microsoft.AspNetCore.SignalR;

namespace McvBus.Api.Hubs;

public class TrackingHubContext : ITrackingHubContext
{
    private readonly IHubContext<TrackingHub> _hub;

    public TrackingHubContext(IHubContext<TrackingHub> hub) => _hub = hub;

    public Task SendLocationUpdatedAsync(int tripId, LocationUpdatedPayload payload, CancellationToken ct) =>
        _hub.Clients.Group($"trip-{tripId}").SendAsync("LocationUpdated", payload, ct);

    public Task SendTripStartedAsync(int tripId, TripStartedPayload payload, CancellationToken ct) =>
        Task.WhenAll(
            _hub.Clients.Group($"trip-{tripId}").SendAsync("TripStarted", payload, ct),
            _hub.Clients.Group("admin-feed").SendAsync("TripStarted", payload, ct));

    public Task SendTripEndedAsync(int tripId, TripEndedPayload payload, CancellationToken ct) =>
        Task.WhenAll(
            _hub.Clients.Group($"trip-{tripId}").SendAsync("TripEnded", payload, ct),
            _hub.Clients.Group("admin-feed").SendAsync("TripEnded", payload, ct));

    public Task SendStopArrivedAsync(int tripId, StopArrivedPayload payload, CancellationToken ct) =>
        Task.WhenAll(
            _hub.Clients.Group($"trip-{tripId}").SendAsync("StopArrived", payload, ct),
            _hub.Clients.Group("admin-feed").SendAsync("StopArrived", payload, ct));

    public Task SendEtaUpdatedAsync(int tripId, EtaUpdatedPayload payload, CancellationToken ct) =>
        _hub.Clients.Group($"trip-{tripId}").SendAsync("EtaUpdated", payload, ct);

    public Task SendDelayAlertAsync(DelayAlertPayload payload, CancellationToken ct) =>
        _hub.Clients.Group("admin-feed").SendAsync("DelayAlert", payload, ct);

    public Task SendIncidentReportedAsync(IncidentReportedPayload payload, CancellationToken ct) =>
        _hub.Clients.Group("admin-feed").SendAsync("IncidentReported", payload, ct);

    public Task SendTripReplacedAsync(int originalTripId, int newTripId, TripReplacedPayload payload, CancellationToken ct) =>
        Task.WhenAll(
            _hub.Clients.Group($"trip-{originalTripId}").SendAsync("TripReplaced", payload, ct),
            _hub.Clients.Group($"trip-{newTripId}").SendAsync("TripReplaced", payload, ct),
            _hub.Clients.Group("admin-feed").SendAsync("TripReplaced", payload, ct));

    public Task SendRequestSubmittedAsync(RequestSubmittedPayload payload, CancellationToken ct) =>
        _hub.Clients.Group("admin-feed").SendAsync("RequestSubmitted", payload, ct);

    public Task SendTripStaleAsync(TripStalePayload payload, CancellationToken ct) =>
        _hub.Clients.Group("admin-feed").SendAsync("TripStale", payload, ct);

    public Task SendTripAutoClosedAsync(int tripId, TripAutoClosedPayload payload, CancellationToken ct) =>
        Task.WhenAll(
            _hub.Clients.Group($"trip-{tripId}").SendAsync("TripAutoClosed", payload, ct),
            _hub.Clients.Group("admin-feed").SendAsync("TripAutoClosed", payload, ct));
}
