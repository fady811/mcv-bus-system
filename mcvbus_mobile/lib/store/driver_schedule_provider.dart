/// Driver schedule state — Riverpod Notifier for DriverHomeScreen (Phase 6).
///
/// Loads GET /trips/my?from=today&to=today — the same endpoint as the
/// employee trip history (trip_history_provider.dart), but scoped to today
/// only and sorted earliest-first to match a schedule rather than a history.
library;

import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/trips_api.dart';
import '../models/trip.dart';
import '../utils/enums.dart';
import 'trip_provider.dart' show tripsApiProvider;

// ── State ─────────────────────────────────────────────────────────────────

class DriverScheduleState {
  final List<TripSummaryDto> trips;
  final bool    isLoading;
  final String? error;

  const DriverScheduleState({
    this.trips     = const [],
    this.isLoading = false,
    this.error,
  });

  /// The trip to highlight with the amber left border:
  /// an already-InProgress trip takes priority (it IS the current trip),
  /// otherwise the earliest still-Scheduled trip today.
  TripSummaryDto? get highlightedTrip {
    for (final t in trips) {
      if (t.status == TripStatus.inProgress) return t;
    }
    for (final t in trips) {
      if (t.status == TripStatus.scheduled) return t;
    }
    return null;
  }

  DriverScheduleState copyWith({
    List<TripSummaryDto>? trips,
    bool?   isLoading,
    String? error,
    bool    clearError = false,
  }) {
    return DriverScheduleState(
      trips:     trips     ?? this.trips,
      isLoading: isLoading ?? this.isLoading,
      error:     clearError ? null : error ?? this.error,
    );
  }
}

// ── Notifier ──────────────────────────────────────────────────────────────

class DriverScheduleNotifier extends Notifier<DriverScheduleState> {
  late TripsApi _api;

  @override
  DriverScheduleState build() {
    _api = ref.read(tripsApiProvider);
    Future.microtask(loadSchedule);
    return const DriverScheduleState(isLoading: true);
  }

  Future<void> loadSchedule() async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final today = DateTime.now();
      final trips = await _api.getMyTrips(from: today, to: today);
      trips.sort((a, b) => a.scheduledStart.compareTo(b.scheduledStart));
      state = state.copyWith(trips: trips, isLoading: false);
    } catch (e, stack) {
      debugPrint('[DriverScheduleNotifier] loadSchedule failed: $e\n$stack');
      state = state.copyWith(isLoading: false, error: 'Failed to load your schedule.');
    }
  }
}

// ── Providers ─────────────────────────────────────────────────────────────

final driverScheduleProvider =
    NotifierProvider<DriverScheduleNotifier, DriverScheduleState>(DriverScheduleNotifier.new);
