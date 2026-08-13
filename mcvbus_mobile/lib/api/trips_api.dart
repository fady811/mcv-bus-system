/// Trips API — thin HTTP layer, no business logic.
library;

import 'package:dio/dio.dart';
import '../db/location_db.dart';
import '../models/trip.dart';

class TripsApi {
  final Dio _dio;
  const TripsApi(this._dio);

  /// GET /trips/active
  /// Returns the trip currently serving the employee's assigned route,
  /// or null if no trip is in progress.
  Future<ActiveTripDto?> getActive() async {
    final response = await _dio.get<dynamic>('/trips/active');
    if (response.statusCode == 204 || response.data == null) return null;
    return ActiveTripDto.fromJson(response.data as Map<String, dynamic>);
  }

  /// GET /trips/{id}/location/latest
  /// Returns the latest GPS point for a trip, or null if no points yet.
  /// Used as polling fallback when SignalR is unavailable.
  Future<TripLocationDto?> getLatestLocation(int tripId) async {
    try {
      final response = await _dio.get<dynamic>('/trips/$tripId/location/latest');
      if (response.statusCode == 204 || response.data == null) return null;
      return TripLocationDto.fromJson(response.data as Map<String, dynamic>);
    } on DioException catch (e) {
      // 404 = trip ended or not found — expected during normal operation
      if (e.response?.statusCode == 404) return null;
      rethrow;
    }
  }

  /// GET /trips/{id}/eta?stopId={stopId}
  /// ⚠ Backend Phase 7 — returns null until the endpoint is implemented.
  Future<EtaDto?> getEta(int tripId, int stopId) async {
    try {
      final response = await _dio.get<dynamic>(
        '/trips/$tripId/eta',
        queryParameters: {'stopId': stopId},
      );
      if (response.data == null) return null;
      return EtaDto.fromJson(response.data as Map<String, dynamic>);
    } on DioException catch (e) {
      // 404 = trip or stop not found; 501 = not yet implemented
      if (e.response?.statusCode == 404 ||
          e.response?.statusCode == 501) return null;
      rethrow;
    }
  }

  /// GET /trips/my
  /// Trip history. Driver → trips they drove. Employee → trips on their
  /// assigned route(s) — the backend picks the filter based on the caller's
  /// role, this call is identical for both.
  Future<List<TripSummaryDto>> getMyTrips({DateTime? from, DateTime? to}) async {
    final response = await _dio.get<List<dynamic>>(
      '/trips/my',
      queryParameters: {
        if (from != null) 'from': _dateOnly(from),
        if (to   != null) 'to':   _dateOnly(to),
      },
    );
    return (response.data ?? [])
        .map((e) => TripSummaryDto.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// GET /trips/{id}
  Future<TripDetailDto> getTripDetail(int tripId) async {
    final response = await _dio.get<dynamic>('/trips/$tripId');
    return TripDetailDto.fromJson(response.data as Map<String, dynamic>);
  }

  /// GET /trips/{id}/arrivals
  /// ⚠ Backend Phase 7 — returns an empty list until the endpoint exists,
  /// so the caller can render its "not yet available" empty state.
  Future<List<StopArrivalDto>> getArrivals(int tripId) async {
    try {
      final response = await _dio.get<List<dynamic>>('/trips/$tripId/arrivals');
      return (response.data ?? [])
          .map((e) => StopArrivalDto.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      if (e.response?.statusCode == 404 ||
          e.response?.statusCode == 501) return [];
      rethrow;
    }
  }

  /// POST /trips/{id}/ratings
  /// Throws [DioException] on failure — callers check `e.response?.data['code']`
  /// for `ALREADY_RATED` (dismiss silently) vs. other conflicts (show message).
  Future<void> submitRating(int tripId, SubmitRatingBody body) async {
    await _dio.post<void>('/trips/$tripId/ratings', data: body.toJson());
  }

  /// POST /trips/{id}/start
  ///
  /// [idempotencyKey] must be generated once by the caller and reused on
  /// retry of the *same* start attempt — that's what makes a retried request
  /// safe (the backend treats a repeated key as "already done, return the
  /// same result" rather than starting the trip twice).
  /// Throws [DioException] on failure — callers check `e.response?.data['code']`
  /// for `TRIP_ALREADY_STARTED` (navigate to Active Trip anyway, it's idempotent)
  /// vs. `TRIP_NOT_SCHEDULED` / `403` (show the error).
  Future<TripStartedDto> startTrip(
    int tripId, {
    required double latitude,
    required double longitude,
    required DateTime startedAt,
    required String idempotencyKey,
  }) async {
    final response = await _dio.post<dynamic>(
      '/trips/$tripId/start',
      data: {
        'latitude':  latitude,
        'longitude': longitude,
        'startedAt': startedAt.toIso8601String(),
      },
      options: Options(headers: {'Idempotency-Key': idempotencyKey}),
    );
    return TripStartedDto.fromJson(response.data as Map<String, dynamic>);
  }

  /// POST /trips/{id}/end — see [startTrip] for the idempotency key contract.
  Future<TripDetailDto> endTrip(
    int tripId, {
    required double latitude,
    required double longitude,
    required DateTime endedAt,
    required String idempotencyKey,
  }) async {
    final response = await _dio.post<dynamic>(
      '/trips/$tripId/end',
      data: {
        'latitude':  latitude,
        'longitude': longitude,
        'endedAt':   endedAt.toIso8601String(),
      },
      options: Options(headers: {'Idempotency-Key': idempotencyKey}),
    );
    return TripDetailDto.fromJson(response.data as Map<String, dynamic>);
  }

  /// POST /trips/{id}/heartbeat — liveness ping, sent every 60s while a
  /// trip is InProgress. 404 means the trip is gone (force-ended by an
  /// admin) — the caller stops the heartbeat timer and navigates away.
  Future<void> sendHeartbeat(int tripId) async {
    await _dio.post<void>('/trips/$tripId/heartbeat');
  }

  /// POST /trips/{id}/locations — batch upload GPS points (Phase 8).
  ///
  /// [points] are read from the SQLite offline buffer. Each point already has
  /// a [clientPointId] (UUID v4) that the server uses for deduplication —
  /// retrying the same batch is always safe.
  ///
  /// Max 500 points per call ([AppConstants.maxBatchSize]).
  /// Returns 202 on success. Throws [DioException] on failure:
  ///   403 → driver is not assigned to this trip (stop the service)
  ///   409 → trip is no longer in progress (stop the service)
  ///   429 → rate-limited; caller applies exponential backoff
  Future<BatchUploadResult> uploadLocations(
    int tripId,
    List<LocationPoint> points,
  ) async {
    final response = await _dio.post<dynamic>(
      '/trips/$tripId/locations',
      data: {
        'points': points.map((p) => p.toApiJson()).toList(),
      },
    );
    return BatchUploadResult.fromJson(response.data as Map<String, dynamic>);
  }

  /// GET /trips/{id}/attendance
  Future<List<AttendanceRecordDto>> getAttendance(int tripId) async {
    final response = await _dio.get<List<dynamic>>('/trips/$tripId/attendance');
    return (response.data ?? [])
        .map((e) => AttendanceRecordDto.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// PUT /trips/{id}/attendance — send only the rows that changed.
  Future<void> updateAttendance(int tripId, UpdateAttendanceBody body) async {
    await _dio.put<void>('/trips/$tripId/attendance', data: body.toJson());
  }

  static String _dateOnly(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';
}
