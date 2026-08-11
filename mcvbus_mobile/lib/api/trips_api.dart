/// Trips API — thin HTTP layer, no business logic.
library;

import 'package:dio/dio.dart';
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
}
