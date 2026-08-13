/// Trip history state — Riverpod Notifier for the employee History tab.
///
/// Loads GET /trips/my (role-agnostic — the backend filters by the
/// caller's role: driver's own trips vs. an employee's route trips).
library;

import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/trips_api.dart';
import '../models/trip.dart';
import 'trip_provider.dart' show tripsApiProvider;

// ── State ─────────────────────────────────────────────────────────────────

class TripHistoryState {
  final List<TripSummaryDto> trips;
  final bool    isLoading;
  final String? error;

  const TripHistoryState({
    this.trips     = const [],
    this.isLoading = false,
    this.error,
  });

  TripHistoryState copyWith({
    List<TripSummaryDto>? trips,
    bool?   isLoading,
    String? error,
    bool    clearError = false,
  }) {
    return TripHistoryState(
      trips:     trips     ?? this.trips,
      isLoading: isLoading ?? this.isLoading,
      error:     clearError ? null : error ?? this.error,
    );
  }
}

// ── Notifier ──────────────────────────────────────────────────────────────

class TripHistoryNotifier extends Notifier<TripHistoryState> {
  late TripsApi _api;

  @override
  TripHistoryState build() {
    _api = ref.read(tripsApiProvider);
    Future.microtask(loadHistory);
    return const TripHistoryState(isLoading: true);
  }

  /// Loads the last 90 days of trips, newest first.
  Future<void> loadHistory() async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final now   = DateTime.now();
      final trips = await _api.getMyTrips(
        from: now.subtract(const Duration(days: 90)),
        to:   now,
      );
      trips.sort((a, b) => b.scheduledStart.compareTo(a.scheduledStart));
      state = state.copyWith(trips: trips, isLoading: false);
    } catch (e, stack) {
      debugPrint('[TripHistoryNotifier] loadHistory failed: $e\n$stack');
      state = state.copyWith(isLoading: false, error: 'Failed to load trip history.');
    }
  }
}

// ── Providers ─────────────────────────────────────────────────────────────

final tripHistoryProvider =
    NotifierProvider<TripHistoryNotifier, TripHistoryState>(TripHistoryNotifier.new);
