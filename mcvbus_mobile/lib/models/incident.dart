/// Incident domain models — Phase 9: Driver: Report Incident.
library;

import '../utils/enums.dart';

// ── Request body ──────────────────────────────────────────────────────────

/// Body for POST /trips/{tripId}/incidents.
class ReportIncidentBody {
  final IncidentType incidentType;
  final int          severity;   // 1–5 (maps to backend Severity byte)
  final String?      description;
  final double?      latitude;
  final double?      longitude;

  const ReportIncidentBody({
    required this.incidentType,
    required this.severity,
    this.description,
    this.latitude,
    this.longitude,
  });

  Map<String, dynamic> toJson() => {
    'incidentType': _incidentTypeToJson(incidentType),
    'severity':     severity,
    if (description != null && description!.isNotEmpty)
      'description': description,
    if (latitude  != null) 'latitude':  latitude,
    if (longitude != null) 'longitude': longitude,
  };

  static String _incidentTypeToJson(IncidentType t) => switch (t) {
    IncidentType.breakdown => 'Breakdown',
    IncidentType.accident  => 'Accident',
    IncidentType.traffic   => 'Traffic',
    IncidentType.other     => 'Other',
  };
}

// ── Response ──────────────────────────────────────────────────────────────

/// Response from POST /trips/{tripId}/incidents (201 Created).
class IncidentDto {
  final int          incidentId;
  final int          tripId;
  final int          driverId;
  final String       driverName;
  final IncidentType incidentType;
  final int          severity;
  final String?      description;
  final double?      latitude;
  final double?      longitude;
  final DateTime     reportedAt;
  final bool         isResolved;

  const IncidentDto({
    required this.incidentId,
    required this.tripId,
    required this.driverId,
    required this.driverName,
    required this.incidentType,
    required this.severity,
    this.description,
    this.latitude,
    this.longitude,
    required this.reportedAt,
    required this.isResolved,
  });

  factory IncidentDto.fromJson(Map<String, dynamic> json) {
    return IncidentDto(
      incidentId:   json['incidentId']   as int,
      tripId:       json['tripId']       as int,
      driverId:     json['driverId']     as int,
      driverName:   json['driverName']   as String,
      incidentType: _parseType(json['incidentType'] as String),
      severity:     json['severity']     as int,
      description:  json['description']  as String?,
      latitude:     (json['latitude']    as num?)?.toDouble(),
      longitude:    (json['longitude']   as num?)?.toDouble(),
      reportedAt:   DateTime.parse(json['reportedAt'] as String),
      isResolved:   json['isResolved']   as bool,
    );
  }

  static IncidentType _parseType(String raw) => switch (raw.toLowerCase()) {
    'breakdown' => IncidentType.breakdown,
    'accident'  => IncidentType.accident,
    'traffic'   => IncidentType.traffic,
    _           => IncidentType.other,
  };
}
