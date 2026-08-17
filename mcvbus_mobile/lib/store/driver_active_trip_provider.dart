/// Driver active-trip state — Riverpod Notifier for TripStartScreen and
/// ActiveTripScreen (Phase 7: Trip Lifecycle).
library;

import 'dart:async';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:uuid/uuid.dart';
import '../models/trip.dart';
import '../services/driver_trip_service.dart';
import '../store/location_upload_provider.dart';
import '../utils/result.dart';

const _heartbeatInterval = Duration(seconds: 60);

// ── State ─────────────────────────────────────────────────────────────────

class DriverActiveTripState {
  /// Populated on a successful POST /start. Null when the screen was reached
  /// via the TRIP_ALREADY_STARTED path (see DriverTripService) — the map
  /// then has no stop markers until the next SignalR event, degrading the
  /// same way the employee arrivals timeline does for a deferred endpoint.
  final TripStartedDto? trip;

  final bool    isStarting;
  final bool    isEnding;
  final String? startError;
  final String? endError;

  /// Live GPS reads while the trip is active — display only (Phase 8 owns
  /// buffering/upload).
  final Position? position;

  final Set<int> arrivedStopIds;
  final int?     nextStopId;
  final int?     etaMinutes;
  final String?  etaSource;

  final bool    isTripStale;
  final String? bannerMessage;

  /// True once TripAutoClosed fires or a heartbeat 404s — the screen should
  /// navigate back to the schedule.
  final bool wasClosedRemotely;

  /// True when the OS denied (or the driver refused) location permission,
  /// so the live position stream never started — the bus won't move on the
  /// map until this is resolved. Distinct from [isTripStale] (signal lost
  /// after tracking was working) and shown with its own banner.
  final bool gpsPermissionDenied;

  const DriverActiveTripState({
    this.trip,
    this.isStarting = false,
    this.isEnding   = false,
    this.startError,
    this.endError,
    this.position,
    this.arrivedStopIds = const {},
    this.nextStopId,
    this.etaMinutes,
    this.etaSource,
    this.isTripStale = false,
    this.bannerMessage,
    this.wasClosedRemotely = false,
    this.gpsPermissionDenied = false,
  });

  DriverActiveTripState copyWith({
    TripStartedDto? trip,
    bool?    isStarting,
    bool?    isEnding,
    String?  startError,
    String?  endError,
    Position? position,
    Set<int>? arrivedStopIds,
    int?     nextStopId,
    int?     etaMinutes,
    String?  etaSource,
    bool?    isTripStale,
    String?  bannerMessage,
    bool?    wasClosedRemotely,
    bool?    gpsPermissionDenied,
    bool     clearStartError = false,
    bool     clearEndError   = false,
  }) {
    return DriverActiveTripState(
      trip:                trip                ?? this.trip,
      isStarting:          isStarting          ?? this.isStarting,
      isEnding:            isEnding            ?? this.isEnding,
      startError:          clearStartError     ? null : startError ?? this.startError,
      endError:            clearEndError       ? null : endError   ?? this.endError,
      position:            position            ?? this.position,
      arrivedStopIds:      arrivedStopIds      ?? this.arrivedStopIds,
      nextStopId:          nextStopId          ?? this.nextStopId,
      etaMinutes:          etaMinutes          ?? this.etaMinutes,
      etaSource:           etaSource           ?? this.etaSource,
      isTripStale:         isTripStale         ?? this.isTripStale,
      bannerMessage:       bannerMessage       ?? this.bannerMessage,
      wasClosedRemotely:   wasClosedRemotely   ?? this.wasClosedRemotely,
      gpsPermissionDenied: gpsPermissionDenied ?? this.gpsPermissionDenied,
    );
  }
}

// ── Notifier ──────────────────────────────────────────────────────────────

class DriverActiveTripNotifier extends Notifier<DriverActiveTripState> {
  late DriverTripService _service;

  Timer?                              _heartbeatTimer;
  StreamSubscription<Position>?       _positionSub;
  String?                             _startIdempotencyKey;
  String?                             _endIdempotencyKey;
  int?                                _subscribedTripId;

  @override
  DriverActiveTripState build() {
    _service = ref.read(driverTripServiceProvider);
    ref.onDispose(_cleanup);
    return const DriverActiveTripState();
  }

  // ── Location service delegation ──────────────────────────────────────────

  Future<void> _startLocationService(int tripId) async {
    await ref.read(locationUploadProvider.notifier).startForTrip(tripId);
  }

  Future<void> _stopLocationService() async {
    await ref.read(locationUploadProvider.notifier).stopAndFlush();
  }

  // ── Start ────────────────────────────────────────────────────────────────

  /// Idempotency key is generated once and cached per trip attempt — a retry
  /// (e.g. the driver taps Start again after a network error) reuses it, so
  /// the backend treats it as the same attempt rather than a second start.
  Future<Result<TripStartedDto>> startTrip(int tripId) async {
    state = state.copyWith(isStarting: true, clearStartError: true);
    _startIdempotencyKey ??= const Uuid().v4();

    // _service.startTrip already converts the failures it knows about
    // (DioException, LocationException) into Failure — but anything else
    // unexpected (e.g. a raw platform exception from a missing manifest
    // permission) must not escape uncaught, or isStarting never resets and
    // the button spins forever with no way out.
    Result<TripStartedDto> result;
    try {
      result = await _service.startTrip(tripId, idempotencyKey: _startIdempotencyKey!);
    } catch (e) {
      debugPrint('[DriverActiveTripNotifier] startTrip unexpected error: $e');
      result = Failure('UNEXPECTED_ERROR', 'Something went wrong starting the trip. Please try again.');
    }

    switch (result) {
      case Success(:final data):
        state = state.copyWith(trip: data, isStarting: false);
        await _afterStarted(tripId);
      case Failure(:final message):
        state = state.copyWith(isStarting: false, startError: message);
    }
    return result;
  }

  /// Called both on a fresh 200 start and on the idempotent
  /// TRIP_ALREADY_STARTED path (screen calls this directly — see
  /// TripStartScreen) so heartbeat/position/SignalR always attach.
  Future<void> _afterStarted(int tripId) async {
    _startHeartbeat(tripId);
    await _startPositionStream();
    await _startLocationService(tripId); // Phase 8 — GPS buffer + upload
    await _service.subscribeToTrip(tripId, notifier: this);
    _subscribedTripId = tripId;
  }

  /// Entry point for the TRIP_ALREADY_STARTED (409) path — attaches the
  /// lifecycle machinery without a TripStartedDto (no stops list available).
  Future<void> attachToAlreadyStartedTrip(int tripId) => _afterStarted(tripId);

  // ── End ──────────────────────────────────────────────────────────────────

  Future<Result<TripDetailDto>> endTrip(int tripId) async {
    state = state.copyWith(isEnding: true, clearEndError: true);
    _endIdempotencyKey ??= const Uuid().v4();

    Result<TripDetailDto> result;
    try {
      result = await _service.endTrip(tripId, idempotencyKey: _endIdempotencyKey!);
    } catch (e) {
      debugPrint('[DriverActiveTripNotifier] endTrip unexpected error: $e');
      result = Failure('UNEXPECTED_ERROR', 'Something went wrong ending the trip. Please try again.');
    }

    switch (result) {
      case Success():
        _cleanup();
        state = const DriverActiveTripState();
      case Failure(:final message):
        state = state.copyWith(isEnding: false, endError: message);
    }
    return result;
  }

  // ── Heartbeat ────────────────────────────────────────────────────────────

  void _startHeartbeat(int tripId) {
    _heartbeatTimer?.cancel();
    _heartbeatTimer = Timer.periodic(_heartbeatInterval, (_) async {
      final ok = await _service.sendHeartbeat(tripId);
      if (!ok) {
        _heartbeatTimer?.cancel();
        state = state.copyWith(
          wasClosedRemotely: true,
          bannerMessage: 'This trip is no longer active.',
        );
      }
    });
  }

  // ── Position stream (display only — Phase 8 owns upload/buffering) ───────

  Future<void> _startPositionStream() async {
    if (!await _ensureLocationPermission()) {
      state = state.copyWith(
        gpsPermissionDenied: true,
        bannerMessage: 'GPS permission required to start tracking.',
      );
      debugPrint('[DriverActiveTripNotifier] location permission denied — position stream not started');
      return;
    }

    state = state.copyWith(gpsPermissionDenied: false);

    _positionSub?.cancel();
    _positionSub = Geolocator.getPositionStream(
      locationSettings: const LocationSettings(
        accuracy:       LocationAccuracy.high,
        distanceFilter: 5,
      ),
    ).listen(
      (pos) => state = state.copyWith(position: pos),
      onError: (e) {
        debugPrint('[DriverActiveTripNotifier] position stream error: $e');
        state = state.copyWith(
          gpsPermissionDenied: true,
          bannerMessage: 'GPS permission required to start tracking.',
        );
      },
    );
  }

  /// Checks (and if needed requests) location permission. Returns false for
  /// `denied`, `deniedForever`, and `unableToDetermine` — the caller shows a
  /// banner instead of silently leaving the bus stuck on the map.
  Future<bool> _ensureLocationPermission() async {
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    return permission == LocationPermission.always ||
        permission == LocationPermission.whileInUse;
  }

  // ── SignalR event handlers ─────────────────────────────────────────────

  void onStopArrived(Map<String, dynamic> payload) {
    final stopId = payload['stopId'] as int?;
    if (stopId == null) return;

    final updated = {...state.arrivedStopIds, stopId};
    state = state.copyWith(arrivedStopIds: updated, nextStopId: _computeNextStop(updated));
  }

  void onEtaUpdated(Map<String, dynamic> payload) {
    final stopId = payload['stopId'] as int?;
    if (stopId == null || stopId != state.nextStopId) return;

    state = state.copyWith(
      etaMinutes: payload['etaMinutes'] as int?,
      etaSource:  payload['source'] as String?,
    );
  }

  void onTripStale(Map<String, dynamic> _) {
    state = state.copyWith(
      isTripStale:   true,
      bannerMessage: 'Signal lost — heartbeat may have failed. Retrying now.',
    );
    // "Trigger immediate heartbeat" per the SignalR event table — the next
    // periodic tick would happen anyway, but don't make the driver wait for it.
    final tripId = state.trip?.tripId ?? _subscribedTripId;
    if (tripId != null) {
      _service.sendHeartbeat(tripId);
    }
  }

  void onTripAutoClosed(Map<String, dynamic> _) {
    state = state.copyWith(
      wasClosedRemotely: true,
      isTripStale:       false,
      bannerMessage:     'Trip was auto-closed due to signal loss.',
    );
    _cleanup();
  }

  int? _computeNextStop(Set<int> arrived) {
    final stops = state.trip?.stops;
    if (stops == null || stops.isEmpty) return null;
    final sorted = [...stops]..sort((a, b) => a.stopOrder.compareTo(b.stopOrder));
    for (final s in sorted) {
      if (!arrived.contains(s.stopId)) return s.stopId;
    }
    return null; // all stops reached
  }

  // ── Cleanup ──────────────────────────────────────────────────────────────

  void _cleanup() {
    _heartbeatTimer?.cancel();
    _heartbeatTimer = null;
    _positionSub?.cancel();
    _positionSub = null;
    if (_subscribedTripId != null) {
      _service.unsubscribeFromTrip(_subscribedTripId!);
      _subscribedTripId = null;
    }
    _startIdempotencyKey = null;
    _endIdempotencyKey   = null;
    // Phase 8 — flush remaining GPS points before stopping
    _stopLocationService();
  }
}

// ── Providers ─────────────────────────────────────────────────────────────

/// Override in main.dart ProviderScope with the real DriverTripService instance.
final driverTripServiceProvider = Provider<DriverTripService>((_) =>
    throw UnimplementedError('driverTripServiceProvider must be overridden in main.dart'));

final driverActiveTripProvider =
    NotifierProvider<DriverActiveTripNotifier, DriverActiveTripState>(DriverActiveTripNotifier.new);
