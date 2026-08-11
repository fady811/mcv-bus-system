/// RequestsApi — HTTP layer for /requests, /routes, /stops endpoints.
library;

import 'package:dio/dio.dart';
import '../models/request.dart';

class RequestsApi {
  final Dio _dio;
  const RequestsApi(this._dio);

  // ── Requests ──────────────────────────────────────────────────────────

  /// POST /requests — submit a new request. Returns 201 with RequestDto.
  Future<RequestDto> submit(NewRequestBody body) async {
    final response = await _dio.post<dynamic>(
      '/requests',
      data: body.toJson(),
    );
    return RequestDto.fromJson(response.data as Map<String, dynamic>);
  }

  /// GET /requests/my — employee's own request history.
  Future<List<RequestDto>> getMyRequests({
    String? status,
    int     page     = 1,
    int     pageSize = 50,
  }) async {
    final response = await _dio.get<dynamic>(
      '/requests/my',
      queryParameters: {
        'page':     page,
        'pageSize': pageSize,
        if (status != null) 'status': status,
      },
    );
    return parseListResponse(response.data, RequestDto.fromJson);
  }

  /// DELETE /requests/{id} — withdraw a pending request.
  /// Returns the error code string on 409/403/404, null on success.
  Future<String?> withdraw(int requestId) async {
    try {
      await _dio.delete<void>('/requests/$requestId');
      return null;
    } on DioException catch (e) {
      final code = (e.response?.data as Map<String, dynamic>?)?['code']
          as String?;
      return code ?? 'ERROR';
    }
  }

  // ── Routes ────────────────────────────────────────────────────────────

  /// GET /routes?isActive=true — route list for dropdowns.
  Future<List<RouteDto>> getRoutes() async {
    final response = await _dio.get<dynamic>(
      '/routes',
      queryParameters: {'isActive': true, 'pageSize': 100},
    );
    return parseListResponse(response.data, RouteDto.fromJson);
  }

  /// GET /routes/{id} — route detail with stops.
  /// Returns null on 404.
  Future<RouteDetailDto?> getRouteDetail(int routeId) async {
    try {
      final response = await _dio.get<dynamic>('/routes/$routeId');
      return RouteDetailDto.fromJson(response.data as Map<String, dynamic>);
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) return null;
      rethrow;
    }
  }

  // ── Stops ─────────────────────────────────────────────────────────────

  /// GET /stops — stop list for the TemporaryStopChange picker.
  Future<List<StopDto>> getStops({String? search}) async {
    final response = await _dio.get<dynamic>(
      '/stops',
      queryParameters: {
        'pageSize': 100,
        if (search != null && search.isNotEmpty) 'search': search,
      },
    );
    return parseListResponse(response.data, StopDto.fromJson);
  }
}
