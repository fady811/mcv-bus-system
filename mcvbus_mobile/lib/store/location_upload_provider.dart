/// LocationUploadProvider — Phase 8: exposes GPS upload status to the UI.
///
/// State that the Active Trip screen reads:
///   [isOnline]     → false  → show amber "Offline — buffering GPS" banner
///   [pendingCount] → >0     → shown in the banner for debugging / driver info
///
/// The [LocationService] is long-lived for the duration of a trip (survives
/// screen navigation) and lives here so DriverActiveTripNotifier can start/stop
/// it without coupling the service to a particular screen.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../db/location_db.dart';
import '../services/location_service.dart';

// ── State ─────────────────────────────────────────────────────────────────

class LocationUploadState {
  final bool isOnline;
  final int  pendingCount;

  const LocationUploadState({
    this.isOnline     = true,
    this.pendingCount = 0,
  });

  LocationUploadState copyWith({bool? isOnline, int? pendingCount}) {
    return LocationUploadState(
      isOnline:     isOnline     ?? this.isOnline,
      pendingCount: pendingCount ?? this.pendingCount,
    );
  }
}

// ── Notifier ──────────────────────────────────────────────────────────────

class LocationUploadNotifier extends Notifier<LocationUploadState> {
  late LocationService _service;

  @override
  LocationUploadState build() {
    _service = ref.read(locationServiceProvider);

    // Wire the service's status callback into Riverpod state.
    _service.onStatusChanged = (isOnline, pendingCount) {
      state = state.copyWith(isOnline: isOnline, pendingCount: pendingCount);
    };

    // Stop the service (and flush) when this notifier is disposed.
    ref.onDispose(() {
      _service.onStatusChanged = null;
      _service.stop();
    });

    return const LocationUploadState();
  }

  /// Start the location service for [tripId]. Called from
  /// [DriverActiveTripNotifier._afterStarted].
  Future<void> startForTrip(int tripId) async {
    await _service.start(tripId);
  }

  /// Stop the location service and flush remaining points. Called from
  /// [DriverActiveTripNotifier._cleanup].
  Future<void> stopAndFlush() async {
    await _service.stop();
    state = const LocationUploadState(); // reset banner
  }
}

// ── Providers ─────────────────────────────────────────────────────────────

/// Override in main.dart with the real [LocationService] instance.
final locationServiceProvider = Provider<LocationService>((_) =>
    throw UnimplementedError('locationServiceProvider must be overridden in main.dart'));

final locationUploadProvider =
    NotifierProvider<LocationUploadNotifier, LocationUploadState>(
        LocationUploadNotifier.new);
