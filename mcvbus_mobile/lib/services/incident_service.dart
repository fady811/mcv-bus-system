/// IncidentService — business logic for Phase 9: Report Incident.
///
/// Wraps [IncidentsApi] and exposes [Result]-typed returns so the UI
/// never sees raw [DioException] (see Flutter_Standards.md §5).
/// GPS position is attached automatically from the device before the call.
library;

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:geolocator/geolocator.dart';
import '../api/incidents_api.dart';
import '../models/incident.dart';
import '../utils/enums.dart';
import '../utils/result.dart';

class IncidentService {
  final IncidentsApi _api;
  const IncidentService(this._api);

  /// Report an incident for [tripId].
  ///
  /// Current GPS position is fetched and attached to the request if location
  /// permission is granted; if not, the backend uses the trip's last known
  /// location as a fallback (the fields are optional).
  Future<Result<IncidentDto>> report({
    required int          tripId,
    required IncidentType incidentType,
    required int          severity,
    String?               description,
  }) async {
    // Best-effort GPS — non-fatal if unavailable
    final (lat, lng) = await _currentLatLng();

    final body = ReportIncidentBody(
      incidentType: incidentType,
      severity:     severity,
      description:  description,
      latitude:     lat,
      longitude:    lng,
    );

    try {
      final dto = await _api.report(tripId, body);
      return Success(dto);
    } on DioException catch (e) {
      final data    = e.response?.data;
      final code    = (data is Map ? data['code']  as String? : null) ?? 'UNKNOWN';
      final message = (data is Map ? data['title'] as String? : null) ??
                      'Something went wrong. Please try again.';

      // 422: collect field-level errors for the UI
      if (e.response?.statusCode == 422 && data is Map) {
        final errors = data['errors'] as Map<String, dynamic>?;
        final fieldMsg = errors?.values
            .expand((v) => v is List ? v.cast<String>() : [v.toString()])
            .join('\n');
        return Failure(code, fieldMsg ?? message);
      }

      debugPrint('[IncidentService] report failed ($code): $message');
      return Failure(code, message);
    } catch (e, stack) {
      debugPrint('[IncidentService] unexpected error: $e\n$stack');
      return Failure('UNKNOWN', 'Something went wrong. Please try again.');
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  Future<(double?, double?)> _currentLatLng() async {
    try {
      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return (null, null);
      }
      if (!await Geolocator.isLocationServiceEnabled()) return (null, null);

      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      ).timeout(const Duration(seconds: 5));

      return (pos.latitude, pos.longitude);
    } catch (_) {
      // GPS timeout or any other error — the backend falls back to last known
      return (null, null);
    }
  }
}
