/// Trip state — Riverpod Notifier for the employee tracking screen.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/trips_api.dart';
import '../models/trip.dart';
import '../services/signalr_service.dart';
import '../services/trip_service.dart';
import 'auth_provider.dart';

// ── State ─────────────────────────────────────────────────────────────────

class TripState {
  /// The active trip for this employee's route. Null = no active trip.
  final ActiveTripDto? activeTrip;

  /// Latest known bus position (from API poll or SignalR).
  final TripLocationDto? busPosition;

  /// ETA to employee's stop. Null until backend Phase 7 ships.
  final EtaDto? eta;

  /// How many stops remain between the bus and the employee's stop.
  /// Decrements on each StopArrived event.
  final int? stopsAway;

  final bool isLoading;

  /// True when the GPS signal from the bus has been lost (TripStale event).
  final bool isTripStale;

  /// Non-null when a persistent banner should be shown (stale, auto-closed…).
  final String? bannerMessage;

  const TripState({
    this.activeTrip,
    this.busPosition,
    this.eta,
    this.stopsAway,
    this.isLoading = false,
    this.isTripStale = false,
    this.bannerMessage,
  });

  bool get hasActiveTrip => activeTrip != null;

  TripState copyWith({
    ActiveTripDto?    activeTrip,
    TripLocationDto?  busPosition,
    EtaDto?           eta,
    int?              stopsAway,
    bool?             isLoading,
    bool?             isTripStale,
    String?           bannerMessage,
    bool              clearActiveTrip  = false,
    bool              clearBusPosition = false,
    bool              clearBanner      = false,
    bool              clearStopsAway   = false,
  }) {
    return TripState(
      activeTrip:    clearActiveTrip  ? null : activeTrip  ?? this.activeTrip,
      busPosition:   clearBusPosition ? null : busPosition ?? this.busPosition,
      eta:           eta              ?? this.eta,
      stopsAway:     clearStopsAway   ? null : stopsAway   ?? this.stopsAway,
      isLoading:     isLoading        ?? this.isLoading,
      isTripStale:   isTripStale      ?? this.isTripStale,
      bannerMessage: clearBanner      ? null : bannerMessage ?? this.bannerMessage,
    );
  }
}

// ── Notifier ──────────────────────────────────────────────────────────────

class TripNotifier extends Notifier<TripState> {
  late TripService _service;

  @override
  TripState build() {
    _service = ref.read(tripServiceProvider);
    return const TripState();
  }

  Future<void> loadActiveTrip() async {
    state = state.copyWith(isLoading: true);

    final trip = await _service.fetchActiveTrip();
    if (trip == null) {
      state = const TripState(); // no active trip, clear everything
      return;
    }

    state = state.copyWith(
      activeTrip: trip,
      isLoading:  false,
    );

    // The employee's own boarding stop — filters ETA/stop-arrival events
    // down to the stop this employee actually cares about.
    final myStopId = ref.read(authProvider).user?.defaultStopId;

    // Subscribe to real-time events for this trip
    await _service.subscribeToTrip(trip.tripId, notifier: this, myStopId: myStopId);

    // Poll for the current position immediately
    final pos = await _service.fetchLatestLocation(trip.tripId);
    if (pos != null) {
      state = state.copyWith(busPosition: pos);
    }

    // Fetch ETA immediately via REST — don't wait for the next SignalR
    // EtaUpdated push, and this also re-populates ETA on every polling-
    // fallback refresh (see TrackScreen._startPollingFallback).
    if (myStopId != null) {
      final eta = await _service.fetchEta(trip.tripId, myStopId);
      if (eta != null) {
        state = state.copyWith(eta: eta);
      }
    }
  }

  void unsubscribe() {
    if (state.activeTrip != null) {
      _service.unsubscribeFromTrip(state.activeTrip!.tripId);
    }
  }

  // ── SignalR event handlers ─────────────────────────────────────────────

  void onLocationUpdated(Map<String, dynamic> payload) {
    state = state.copyWith(
      busPosition: TripLocationDto.fromSignalR(payload),
      isTripStale: false,
      clearBanner: true,
    );
  }

  void onEtaUpdated(Map<String, dynamic> payload, int? myStopId) {
    final stopId = payload['stopId'] as int?;
    if (myStopId == null || stopId != myStopId) return; // not my stop

    state = state.copyWith(eta: EtaDto.fromJson(payload));
  }

  void onStopArrived(Map<String, dynamic> payload, int? myStopId) {
    final event    = StopArrivedEvent.fromJson(payload);
    final current  = state.stopsAway;

    // If we know how many stops away, decrement; otherwise set to unknown
    final newCount = current != null && current > 0 ? current - 1 : null;

    // If this is my stop, clear the trip — I've been reached
    if (event.stopId == myStopId) {
      state = state.copyWith(
        stopsAway:    0,
        bannerMessage: 'Bus has arrived at your stop!',
      );
    } else {
      state = state.copyWith(stopsAway: newCount ?? 0);
    }
  }

  void onTripStarted(Map<String, dynamic> payload) {
    // A new trip started — reload so we get the full ActiveTripDto
    loadActiveTrip();
  }

  void onTripEnded(Map<String, dynamic> _) {
    state = state.copyWith(
      clearActiveTrip:  true,
      clearBusPosition: true,
      clearStopsAway:   true,
      bannerMessage:    'Trip completed.',
    );
  }

  void onTripStale(Map<String, dynamic> payload) {
    state = state.copyWith(
      isTripStale:   true,
      bannerMessage: 'Bus signal lost. Waiting for reconnection…',
    );
  }

  void onTripAutoClosed(Map<String, dynamic> _) {
    state = state.copyWith(
      clearActiveTrip:  true,
      clearBusPosition: true,
      clearStopsAway:   true,
      isTripStale:      false,
      bannerMessage:    'Trip ended automatically due to signal loss.',
    );
  }
}

// ── Providers ─────────────────────────────────────────────────────────────

/// Override in main.dart ProviderScope with the real TripsApi instance.
final tripsApiProvider = Provider<TripsApi>((_) =>
    throw UnimplementedError('tripsApiProvider must be overridden in main.dart'));

/// Override in main.dart ProviderScope with the real SignalRService instance.
final signalRServiceProvider = Provider<SignalRService>((_) =>
    throw UnimplementedError('signalRServiceProvider must be overridden in main.dart'));

/// Override in main.dart ProviderScope with the real TripService instance.
final tripServiceProvider = Provider<TripService>((_) =>
    throw UnimplementedError('tripServiceProvider must be overridden in main.dart'));

/// The trip state — read by TrackScreen.
final tripProvider = NotifierProvider<TripNotifier, TripState>(TripNotifier.new);
