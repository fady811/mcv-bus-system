/// DriverTripService — business logic for the driver's trip lifecycle
/// (Phase 7: start, end, heartbeat, and the driver-side SignalR events).
///
/// Mirrors TripService's shape (HTTP + SignalR coordination) but for the
/// driver's own trip rather than the employee's tracking view, and exposes
/// [Result] instead of nullable returns so the UI can distinguish "no data"
/// from "this specific error happened" (see Flutter_Standards.md §5).
library;

import 'dart:async' show TimeoutException;
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:geolocator/geolocator.dart';
import '../api/trips_api.dart';
import '../models/trip.dart';
import '../services/signalr_service.dart';
import '../store/driver_active_trip_provider.dart';
import '../utils/result.dart';

/// getCurrentPosition() with no timeLimit can hang indefinitely if the
/// device can't get a GPS fix (indoors, cold start, weak signal) — the
/// Start Trip button would spin forever with no error, since nothing ever
/// throws to reset isStarting. Cap it and fall back to a last-known fix.
const _positionTimeLimit = Duration(seconds: 10);

class DriverTripService {
  final TripsApi       _api;
  final SignalRService _signalR;

  const DriverTripService(this._api, this._signalR);

  // ── HTTP ─────────────────────────────────────────────────────────────────

  Future<Result<TripStartedDto>> startTrip(int tripId, {required String idempotencyKey}) async {
    try {
      final position = await _currentPosition();
      final result = await _api.startTrip(
        tripId,
        latitude:  position.latitude,
        longitude: position.longitude,
        startedAt: DateTime.now().toUtc(),
        idempotencyKey: idempotencyKey,
      );
      return Success(result);
    } on DioException catch (e) {
      return Failure(_codeOf(e), _messageOf(e));
    } on LocationException catch (e) {
      return Failure('LOCATION_ERROR', e.message);
    }
  }

  Future<Result<TripDetailDto>> endTrip(int tripId, {required String idempotencyKey}) async {
    try {
      final position = await _currentPosition();
      final result = await _api.endTrip(
        tripId,
        latitude:  position.latitude,
        longitude: position.longitude,
        endedAt:   DateTime.now().toUtc(),
        idempotencyKey: idempotencyKey,
      );
      return Success(result);
    } on DioException catch (e) {
      return Failure(_codeOf(e), _messageOf(e));
    } on LocationException catch (e) {
      return Failure('LOCATION_ERROR', e.message);
    }
  }

  /// Returns false when the trip is gone (404 — force-ended by an admin),
  /// meaning the caller should stop the heartbeat timer and navigate away.
  /// Any other failure (network blip) is treated as transient — the timer
  /// keeps running and tries again on the next tick.
  Future<bool> sendHeartbeat(int tripId) async {
    try {
      await _api.sendHeartbeat(tripId);
      return true;
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) return false;
      debugPrint('[DriverTripService] heartbeat failed (will retry): $e');
      return true;
    } catch (e) {
      debugPrint('[DriverTripService] heartbeat failed (will retry): $e');
      return true;
    }
  }

  Future<Position> _currentPosition() async {
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      throw const LocationException('Location permission is required to start or end a trip.');
    }
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw const LocationException('Turn on location services to start or end a trip.');
    }

    try {
      return await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy:   LocationAccuracy.high,
          timeLimit:  _positionTimeLimit,
        ),
      );
    } on TimeoutException {
      // No fresh fix in time — fall back to the last known position rather
      // than hanging the Start/End Trip button forever.
      final lastKnown = await Geolocator.getLastKnownPosition();
      if (lastKnown != null) return lastKnown;
      throw const LocationException(
        'Could not get a GPS fix. Move to an open area and try again.');
    }
  }

  // ── SignalR ───────────────────────────────────────────────────────────────

  /// Driver-side events only (see Mobile_App_Tasks.md "SignalR Event Handlers
  /// (Driver)"): StopArrived, EtaUpdated, TripStale, TripAutoClosed.
  Future<void> subscribeToTrip(int tripId, {required DriverActiveTripNotifier notifier}) async {
    if (!_signalR.isConnected) {
      await _signalR.start();
    }
    await _signalR.invoke('SubscribeToTrip', args: [tripId]);

    _signalR.on('stoparrived', (args) {
      if (args.isEmpty) return;
      final payload = args[0] as Map<String, dynamic>;
      if ((payload['tripId'] as int?) == tripId) notifier.onStopArrived(payload);
    });

    _signalR.on('etaupdated', (args) {
      if (args.isEmpty) return;
      final payload = args[0] as Map<String, dynamic>;
      if ((payload['tripId'] as int?) == tripId) notifier.onEtaUpdated(payload);
    });

    _signalR.on('tripstale', (args) {
      notifier.onTripStale(args.isEmpty ? {} : args[0] as Map<String, dynamic>);
    });

    _signalR.on('tripautoclosed', (args) {
      notifier.onTripAutoClosed(args.isEmpty ? {} : args[0] as Map<String, dynamic>);
    });

    debugPrint('[DriverTripService] Subscribed to trip $tripId');
  }

  void unsubscribeFromTrip(int tripId) {
    _signalR
      ..off('stoparrived')
      ..off('etaupdated')
      ..off('tripstale')
      ..off('tripautoclosed');
    debugPrint('[DriverTripService] Unsubscribed from trip $tripId');
  }

  static String _codeOf(DioException e) =>
      (e.response?.data is Map ? e.response!.data['code'] as String? : null) ?? 'UNKNOWN';

  static String _messageOf(DioException e) =>
      (e.response?.data is Map ? e.response!.data['title'] as String? : null) ??
      'Something went wrong. Please try again.';
}

class LocationException implements Exception {
  final String message;
  const LocationException(this.message);
}
