/// IncidentsApi — thin HTTP layer for incident endpoints.
/// No business logic — that lives in IncidentService.
library;

import 'package:dio/dio.dart';
import '../models/incident.dart';

class IncidentsApi {
  final Dio _dio;
  const IncidentsApi(this._dio);

  /// POST /trips/{tripId}/incidents — report a new incident.
  ///
  /// Throws [DioException] on failure — callers check [e.response?.data['code']]:
  ///   403 FORBIDDEN        → driver is not assigned to this trip
  ///   404 NOT_FOUND        → trip not found
  ///   409 CONFLICT         → identical open incident already exists
  ///   422 VALIDATION_ERROR → field-level errors in [e.response?.data['errors']]
  Future<IncidentDto> report(int tripId, ReportIncidentBody body) async {
    final response = await _dio.post<dynamic>(
      '/trips/$tripId/incidents',
      data: body.toJson(),
    );
    return IncidentDto.fromJson(response.data as Map<String, dynamic>);
  }
}
