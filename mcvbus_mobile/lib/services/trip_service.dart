/// TripService — business logic for employee trip tracking.
///
/// Coordinates the HTTP API (TripsApi) and the real-time layer (SignalRService).
/// All SignalR subscriptions are registered here and delegate to TripNotifier.
library;

import 'package:flutter/foundation.dart' show debugPrint;
import '../api/trips_api.dart';
import '../models/trip.dart';
import '../services/signalr_service.dart';
import '../store/trip_provider.dart';

class TripService {
  final TripsApi        _api;
  final SignalRService  _signalR;

  const TripService(this._api, this._signalR);

  // ── HTTP ─────────────────────────────────────────────────────────────────

  Future<ActiveTripDto?> fetchActiveTrip() async {
    try {
      return await _api.getActive();
    } catch (e) {
      debugPrint('[TripService] fetchActiveTrip failed: $e');
      return null;
    }
  }

  Future<TripLocationDto?> fetchLatestLocation(int tripId) async {
    try {
      return await _api.getLatestLocation(tripId);
    } catch (e) {
      debugPrint('[TripService] fetchLatestLocation failed: $e');
      return null;
    }
  }

  Future<EtaDto?> fetchEta(int tripId, int stopId) async {
    try {
      return await _api.getEta(tripId, stopId);
    } catch (e) {
      debugPrint('[TripService] fetchEta failed: $e');
      return null;
    }
  }

  // ── SignalR ───────────────────────────────────────────────────────────────

  /// Connect and subscribe to all events for [tripId].
  /// [notifier] receives callbacks for each event.
  /// [myStopId] is the employee's own boarding stop (from their profile's
  /// `defaultStopId`) — used to filter ETA/stop-arrival events down to the
  /// stop this employee actually cares about. Null if the employee has no
  /// default stop assigned yet.
  Future<void> subscribeToTrip(
    int tripId, {
    required TripNotifier notifier,
    int? myStopId,
  }) async {
    // Start connection if not already connected
    if (!_signalR.isConnected) {
      await _signalR.start();
    }

    // Invoke the hub group join
    await _signalR.invoke('SubscribeToTrip', args: [tripId]);

    // Register event handlers — use lowercase method names (SignalRService
    // dispatches in lowercase internally).
    _signalR.on('locationupdated', (args) {
      if (args.isEmpty) return;
      final payload = args[0] as Map<String, dynamic>;
      final payTripId = payload['tripId'] as int?;
      if (payTripId == tripId) notifier.onLocationUpdated(payload);
    });

    _signalR.on('etaupdated', (args) {
      if (args.isEmpty) return;
      notifier.onEtaUpdated(args[0] as Map<String, dynamic>, myStopId);
    });

    _signalR.on('stoparrived', (args) {
      if (args.isEmpty) return;
      notifier.onStopArrived(args[0] as Map<String, dynamic>, myStopId);
    });

    _signalR.on('tripstarted', (args) {
      if (args.isEmpty) return;
      notifier.onTripStarted(args[0] as Map<String, dynamic>);
    });

    _signalR.on('tripended', (args) {
      notifier.onTripEnded(args.isEmpty ? {} : args[0] as Map<String, dynamic>);
    });

    _signalR.on('tripstale', (args) {
      notifier.onTripStale(args.isEmpty ? {} : args[0] as Map<String, dynamic>);
    });

    _signalR.on('tripautoclosed', (args) {
      notifier.onTripAutoClosed(args.isEmpty ? {} : args[0] as Map<String, dynamic>);
    });

    // On reconnect — fill the gap with the latest position from the REST API
    _signalR.onConnectionChanged = (isOffline) {
      if (!isOffline) {
        notifier.loadActiveTrip();
      }
    };

    debugPrint('[TripService] Subscribed to trip $tripId');
  }

  void unsubscribeFromTrip(int tripId) {
    _signalR
      ..off('locationupdated')
      ..off('etaupdated')
      ..off('stoparrived')
      ..off('tripstarted')
      ..off('tripended')
      ..off('tripstale')
      ..off('tripautoclosed');
    _signalR.onConnectionChanged = null;
    debugPrint('[TripService] Unsubscribed from trip $tripId');
  }

  Future<void> disconnect() => _signalR.stop();
}
