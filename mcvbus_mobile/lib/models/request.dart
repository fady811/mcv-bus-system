/// Request domain models — Phase 4.
library;

import '../utils/enums.dart';

// ── Utility ───────────────────────────────────────────────────────────────

/// Parse a paged-object OR flat-array response into a list.
/// Handles both `{ items: [...] }` and `[...]` response shapes.
List<T> parseListResponse<T>(
  dynamic data,
  T Function(Map<String, dynamic>) fromJson,
) {
  if (data is List) {
    return data.map((e) => fromJson(e as Map<String, dynamic>)).toList();
  }
  final map   = data as Map<String, dynamic>;
  final items = map['items'] as List<dynamic>? ?? [];
  return items.map((e) => fromJson(e as Map<String, dynamic>)).toList();
}

// ── Request ───────────────────────────────────────────────────────────────

/// A single employee request from GET /requests/my or POST /requests response.
class RequestDto {
  final int           requestId;
  final String        requestType; // "RouteChange" | "Absence" | "LateArrival" | "TemporaryStopChange"
  final String        targetDate;  // "YYYY-MM-DD"
  final RequestStatus status;
  final String?       reason;
  final String?       adminNote;
  final DateTime      createdAt;
  final DateTime?     reviewedAt;

  const RequestDto({
    required this.requestId,
    required this.requestType,
    required this.targetDate,
    required this.status,
    this.reason,
    this.adminNote,
    required this.createdAt,
    this.reviewedAt,
  });

  factory RequestDto.fromJson(Map<String, dynamic> json) {
    return RequestDto(
      requestId:   json['requestId']   as int,
      requestType: json['requestType'] as String,
      targetDate:  json['targetDate']  as String,
      status:      _parseStatus(json['status'] as String? ?? 'Pending'),
      reason:      json['reason']      as String?,
      adminNote:   json['adminNote']   as String?,
      createdAt:   DateTime.parse(json['createdAt'] as String),
      reviewedAt:  json['reviewedAt'] != null
          ? DateTime.parse(json['reviewedAt'] as String)
          : null,
    );
  }

  static RequestStatus _parseStatus(String raw) {
    return switch (raw.toLowerCase()) {
      'pending'   => RequestStatus.pending,
      'approved'  => RequestStatus.approved,
      'rejected'  => RequestStatus.rejected,
      'cancelled' => RequestStatus.cancelled,
      _           => RequestStatus.pending,
    };
  }

  /// Human-readable type label.
  String get typeLabel => switch (requestType) {
    'RouteChange'          => 'Route Change',
    'Absence'              => 'Absence',
    'LateArrival'          => 'Late Arrival',
    'TemporaryStopChange'  => 'Stop Change',
    _                      => requestType,
  };

  bool get isPending => status == RequestStatus.pending;
}

// ── Route ─────────────────────────────────────────────────────────────────

class RouteDto {
  final int    routeId;
  final String routeName;
  final int    direction; // 1 = inbound, 2 = outbound
  final bool   isActive;

  const RouteDto({
    required this.routeId,
    required this.routeName,
    required this.direction,
    required this.isActive,
  });

  factory RouteDto.fromJson(Map<String, dynamic> json) {
    return RouteDto(
      routeId:   json['routeId']   as int,
      routeName: json['routeName'] as String,
      direction: json['direction'] as int? ?? 1,
      isActive:  json['isActive']  as bool? ?? true,
    );
  }
}

// ── Route stop (detail) ───────────────────────────────────────────────────

class RouteStopDto {
  final int     routeStopId;
  final int     stopId;
  final String  stopName;
  final int     stopOrder;
  final String? scheduledTime; // "07:00"

  const RouteStopDto({
    required this.routeStopId,
    required this.stopId,
    required this.stopName,
    required this.stopOrder,
    this.scheduledTime,
  });

  factory RouteStopDto.fromJson(Map<String, dynamic> json) {
    return RouteStopDto(
      routeStopId:   json['routeStopId']   as int,
      stopId:        json['stopId']        as int,
      stopName:      json['stopName']      as String,
      stopOrder:     json['stopOrder']     as int,
      scheduledTime: json['scheduledTime'] as String?,
    );
  }
}

class RouteDetailDto {
  final int             routeId;
  final String          routeName;
  final List<RouteStopDto> stops;

  const RouteDetailDto({
    required this.routeId,
    required this.routeName,
    required this.stops,
  });

  factory RouteDetailDto.fromJson(Map<String, dynamic> json) {
    final rawStops = json['stops'] as List<dynamic>? ?? [];
    return RouteDetailDto(
      routeId:   json['routeId']   as int,
      routeName: json['routeName'] as String,
      stops:     rawStops
          .map((s) => RouteStopDto.fromJson(s as Map<String, dynamic>))
          .toList(),
    );
  }
}

// ── Stop ──────────────────────────────────────────────────────────────────

class StopDto {
  final int    stopId;
  final String stopName;

  const StopDto({required this.stopId, required this.stopName});

  factory StopDto.fromJson(Map<String, dynamic> json) {
    return StopDto(
      stopId:   json['stopId']   as int,
      stopName: json['stopName'] as String,
    );
  }
}

// ── New request body ──────────────────────────────────────────────────────

/// Encapsulates all fields for POST /requests.
class NewRequestBody {
  final String  requestType;
  final String  targetDate; // "YYYY-MM-DD"
  final String? reason;

  // RouteChange
  final int? requestedRouteId;
  final int? requestedStopId;

  // Absence
  final String? absenceReason; // "Sick" | "Personal" | "Other"

  // LateArrival
  final String? expectedArrivalTime; // "08:30:00"

  // TemporaryStopChange
  final int? targetStopId;

  const NewRequestBody({
    required this.requestType,
    required this.targetDate,
    this.reason,
    this.requestedRouteId,
    this.requestedStopId,
    this.absenceReason,
    this.expectedArrivalTime,
    this.targetStopId,
  });

  Map<String, dynamic> toJson() => {
    'requestType': requestType,
    'targetDate':  targetDate,
    if (reason              != null) 'reason':               reason,
    if (requestedRouteId    != null) 'requestedRouteId':     requestedRouteId,
    if (requestedStopId     != null) 'requestedStopId':      requestedStopId,
    if (absenceReason       != null) 'absenceReason':        absenceReason,
    if (expectedArrivalTime != null) 'expectedArrivalTime':  expectedArrivalTime,
    if (targetStopId        != null) 'targetStopId':         targetStopId,
  };
}
