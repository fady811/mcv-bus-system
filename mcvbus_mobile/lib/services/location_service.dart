/// LocationService — Phase 8: GPS collection, SQLite buffering, and
/// batch upload to POST /trips/{id}/locations.
///
/// Lifecycle:
///   start(tripId) → called by DriverActiveTripNotifier after a trip starts.
///   stop()        → called on trip end, auto-close, or heartbeat 404.
///
/// Data flow:
///   Geolocator (12-second timer) → LocationDb (SQLite)
///       → upload loop → POST /trips/{id}/locations
///       → mark synced in SQLite
///
/// Connectivity:
///   No external package required. The upload loop detects offline by catching
///   DioException with no response (socket/timeout error) and flips
///   [isOnline] false. When a batch succeeds [isOnline] returns to true,
///   which triggers the UI banner to disappear.
///
/// Backoff:
///   1 s → 2 s → 4 s → 8 s → 16 s → 32 s → 60 s (cap).
///   Resets to 0 s delay on a successful upload.
///
/// Rate-limit (429):
///   Server returns Retry-After header. The service reads it and waits
///   exactly that many seconds before the next attempt.
library;

import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:geolocator/geolocator.dart';
import 'package:uuid/uuid.dart';
import '../api/trips_api.dart';
import '../db/location_db.dart';
import '../utils/constants.dart';

const _uuid = Uuid();

/// Outcome of a single upload attempt.
enum _UploadOutcome {
  success,
  offline,     // socket error / no response → retry with backoff
  rateLimited, // 429 → wait for Retry-After seconds
  fatal,       // 403 / 409 → stop the service permanently
}

class LocationService {
  final TripsApi    _api;
  final LocationDb  _db;

  LocationService(this._api, this._db);

  // ── Internal state ────────────────────────────────────────────────────────

  int?                           _tripId;
  Timer?                         _collectionTimer;
  Timer?                         _uploadTimer;

  /// Notifies the provider of online/offline changes and pending-count updates.
  void Function(bool isOnline, int pendingCount)? onStatusChanged;

  bool _isOnline      = true;
  bool _isRunning     = false;
  int  _pendingCount  = 0;

  bool get isOnline     => _isOnline;
  bool get isRunning    => _isRunning;
  int  get pendingCount => _pendingCount;

  // ── Public API ────────────────────────────────────────────────────────────

  /// Start collecting and uploading GPS points for [tripId].
  /// Safe to call on an already-running service — it does nothing in that case.
  Future<void> start(int tripId) async {
    if (_isRunning) return;
    _tripId    = tripId;
    _isRunning = true;

    await _requestLocationPermission();
    _startCollection();
    _scheduleUpload(delay: Duration.zero);

    debugPrint('[LocationService] Started for trip $tripId');
  }

  /// Stop collecting and uploading. Flushes any remaining buffered points
  /// before shutting down so the server gets as complete a trail as possible.
  Future<void> stop() async {
    if (!_isRunning) return;
    _isRunning = false;

    _collectionTimer?.cancel();
    _collectionTimer = null;
    _uploadTimer?.cancel();
    _uploadTimer = null;

    // Final flush — one last upload attempt before the service goes silent.
    final tripId = _tripId;
    if (tripId != null) {
      await _runUploadCycle(tripId);
    }

    _tripId = null;
    debugPrint('[LocationService] Stopped');
  }

  // ── GPS collection ────────────────────────────────────────────────────────

  void _startCollection() {
    _collectionTimer?.cancel();
    _collectionTimer = Timer.periodic(
      const Duration(seconds: AppConstants.locationIntervalSeconds),
      (_) => _collectPoint(),
    );
    // Collect immediately so the first point isn't delayed by the interval.
    _collectPoint();
  }

  Future<void> _collectPoint() async {
    final tripId = _tripId;
    if (tripId == null || !_isRunning) return;

    try {
      // timeLimit caps a stuck fix (indoors/weak signal) — without it this
      // await can hang well past the next collection tick.
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy:  LocationAccuracy.high,
          timeLimit: Duration(seconds: 10),
        ),
      );
      final point = LocationPoint(
        clientPointId:  _uuid.v4(),
        tripId:         tripId,
        latitude:       position.latitude,
        longitude:      position.longitude,
        // Geolocator returns m/s; API wants km/h
        speed:          position.speed >= 0 ? position.speed * 3.6 : null,
        heading:        position.heading >= 0 ? position.heading : null,
        accuracyMeters: position.accuracy,
        // batteryLevel omitted — battery_plus not yet in pubspec.
        // The API field is optional; the server accepts null.
        recordedAt:     position.timestamp.toUtc().toIso8601String(),
      );

      await _db.insert(point);
      _pendingCount++;
      _notify();
    } catch (e, stack) {
      // Location errors (permission revoked mid-trip, service disabled) are
      // non-fatal — we log and keep trying. The heartbeat will eventually
      // flag the trip as stale if collection stops entirely.
      debugPrint('[LocationService] collect error: $e\n$stack');
    }
  }

  // ── Upload loop ───────────────────────────────────────────────────────────

  /// Schedule the next upload attempt after [delay].
  void _scheduleUpload({required Duration delay}) {
    _uploadTimer?.cancel();
    _uploadTimer = Timer(delay, () async {
      final tripId = _tripId;
      if (tripId == null || !_isRunning) return;

      final (outcome, retryAfter) = await _runUploadCycle(tripId);

      if (!_isRunning) return; // stop() was called while we were uploading

      switch (outcome) {
        case _UploadOutcome.success:
          // Keep draining: if there were 500+ points, more may still be pending.
          _scheduleUpload(delay: const Duration(seconds: AppConstants.locationIntervalSeconds));

        case _UploadOutcome.offline:
          // Back off; retry automatically from the collection timer schedule.
          // The next collection point will also try to upload.
          _scheduleUpload(delay: _backoffDuration(_consecutiveFailures));

        case _UploadOutcome.rateLimited:
          final wait = retryAfter != null
              ? Duration(seconds: retryAfter)
              : const Duration(seconds: 60);
          debugPrint('[LocationService] Rate-limited — waiting $wait');
          _scheduleUpload(delay: wait);

        case _UploadOutcome.fatal:
          debugPrint('[LocationService] Fatal error — stopping service');
          await stop();
      }
    });
  }

  int _consecutiveFailures = 0;

  Duration _backoffDuration(int failures) {
    // 1 s → 2 s → 4 s → 8 s → … capped at 60 s
    final seconds = (1 << failures).clamp(1, 60);
    return Duration(seconds: seconds);
  }

  Future<(_UploadOutcome, int?)> _runUploadCycle(int tripId) async {
    try {
      final batch = await _db.getPending(
        tripId: tripId,
        limit:  AppConstants.maxBatchSize,
      );

      if (batch.isEmpty) {
        _consecutiveFailures = 0;
        _setOnline(true);
        return (_UploadOutcome.success, null);
      }

      final result = await _api.uploadLocations(tripId, batch);

      // Mark every point we sent (accepted + duplicates + rejected) as synced.
      // Rejected points won't be accepted on retry either, so removing them
      // keeps the buffer from growing unboundedly.
      await _db.markSynced(batch.map((p) => p.clientPointId).toList());

      // Prune old synced points so the SQLite file doesn't grow forever.
      await _db.pruneOld(DateTime.now().subtract(const Duration(hours: 24)));

      _pendingCount = (_pendingCount - batch.length).clamp(0, _pendingCount);
      _consecutiveFailures = 0;
      _setOnline(true);

      debugPrint(
        '[LocationService] Uploaded ${batch.length} pts — '
        'accepted=${result.accepted} dup=${result.duplicates} rej=${result.rejected}',
      );

      return (_UploadOutcome.success, null);

    } on DioException catch (e) {
      final status = e.response?.statusCode;

      if (status == 403 || status == 409) {
        // 403 = wrong driver, 409 = trip no longer in progress.
        // Both are permanent — stop the service.
        debugPrint('[LocationService] Upload fatal ($status): ${e.response?.data}');
        return (_UploadOutcome.fatal, null);
      }

      if (status == 429) {
        final retryAfterHeader = e.response?.headers.value('retry-after');
        final retryAfterSeconds = retryAfterHeader != null
            ? int.tryParse(retryAfterHeader)
            : null;
        _consecutiveFailures++;
        _setOnline(true); // server is reachable, we're just throttled
        return (_UploadOutcome.rateLimited, retryAfterSeconds);
      }

      // No response or other network error → offline / transient
      _consecutiveFailures++;
      _setOnline(false);
      debugPrint('[LocationService] Upload offline/transient (failure #$_consecutiveFailures): $e');
      return (_UploadOutcome.offline, null);

    } catch (e, stack) {
      _consecutiveFailures++;
      _setOnline(false);
      debugPrint('[LocationService] Upload unexpected error: $e\n$stack');
      return (_UploadOutcome.offline, null);
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  void _setOnline(bool online) {
    if (_isOnline == online) return;
    _isOnline = online;
    _notify();
  }

  void _notify() {
    onStatusChanged?.call(_isOnline, _pendingCount);
  }

  Future<void> _requestLocationPermission() async {
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (!await Geolocator.isLocationServiceEnabled()) {
      debugPrint('[LocationService] Location services disabled');
    }
  }
}
