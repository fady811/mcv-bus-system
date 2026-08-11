/// Trip domain models used by the employee tracking screen.
library;

import '../utils/enums.dart';

// ── Active trip ───────────────────────────────────────────────────────────

/// Response from GET /trips/active.
/// Null on the wire means no trip is currently serving the employee's route.
class ActiveTripDto {
  final int        tripId;
  final String     busPlate;
  final String     driverName;
  final TripStatus status;
  final DateTime   scheduledStart;

  const ActiveTripDto({
    required this.tripId,
    required this.busPlate,
    required this.driverName,
    required this.status,
    required this.scheduledStart,
  });

  factory ActiveTripDto.fromJson(Map<String, dynamic> json) {
    return ActiveTripDto(
      tripId:         json['tripId']        as int,
      busPlate:       json['busPlate']      as String,
      driverName:     json['driverName']    as String,
      status:         _parseStatus(json['status'] as String),
      scheduledStart: DateTime.parse(json['scheduledStart'] as String),
    );
  }

  static TripStatus _parseStatus(String raw) {
    return switch (raw.toLowerCase()) {
      'scheduled'  => TripStatus.scheduled,
      'inprogress' => TripStatus.inProgress,
      'completed'  => TripStatus.completed,
      'cancelled'  => TripStatus.cancelled,
      'stale'      => TripStatus.stale,
      _            => TripStatus.inProgress,
    };
  }
}

// ── Location point ────────────────────────────────────────────────────────

/// Single GPS point — from GET /trips/{id}/location/latest
/// and from the SignalR LocationUpdated event.
class TripLocationDto {
  final int?    locationId;
  final String? clientPointId;
  final double  latitude;
  final double  longitude;
  final double? speed;        // km/h
  final double? heading;      // degrees 0–360
  final double  accuracyMeters;
  final int?    batteryLevel; // 0–100
  final DateTime recordedAt;

  const TripLocationDto({
    this.locationId,
    this.clientPointId,
    required this.latitude,
    required this.longitude,
    this.speed,
    this.heading,
    required this.accuracyMeters,
    this.batteryLevel,
    required this.recordedAt,
  });

  factory TripLocationDto.fromJson(Map<String, dynamic> json) {
    return TripLocationDto(
      locationId:    json['locationId']    as int?,
      clientPointId: json['clientPointId'] as String?,
      latitude:      (json['latitude']     as num).toDouble(),
      longitude:     (json['longitude']    as num).toDouble(),
      speed:         (json['speed']        as num?)?.toDouble(),
      heading:       (json['heading']      as num?)?.toDouble(),
      accuracyMeters:(json['accuracyMeters'] as num).toDouble(),
      batteryLevel:  json['batteryLevel']  as int?,
      recordedAt:    DateTime.parse(json['recordedAt'] as String),
    );
  }

  /// Build from a SignalR LocationUpdated event payload (fewer fields).
  factory TripLocationDto.fromSignalR(Map<String, dynamic> json) {
    return TripLocationDto(
      latitude:      (json['latitude']  as num).toDouble(),
      longitude:     (json['longitude'] as num).toDouble(),
      speed:         (json['speed']     as num?)?.toDouble(),
      heading:       (json['heading']   as num?)?.toDouble(),
      accuracyMeters: 0,
      recordedAt:    DateTime.parse(json['recordedAt'] as String),
    );
  }
}

// ── ETA ───────────────────────────────────────────────────────────────────

/// Response from GET /trips/{id}/eta?stopId=…
/// ⚠ Backend Phase 7 — not yet available. Model kept for forward-compatibility.
class EtaDto {
  final int    tripId;
  final int    stopId;
  final int    etaMinutes;
  final double confidence;
  final int    basedOnSamples;

  /// "historical" (green confidence) or "routing" (yellow confidence).
  final String source;

  const EtaDto({
    required this.tripId,
    required this.stopId,
    required this.etaMinutes,
    required this.confidence,
    required this.basedOnSamples,
    required this.source,
  });

  factory EtaDto.fromJson(Map<String, dynamic> json) {
    return EtaDto(
      tripId:         json['tripId']         as int,
      stopId:         json['stopId']         as int,
      etaMinutes:     json['etaMinutes']     as int,
      confidence:     (json['confidence']    as num).toDouble(),
      basedOnSamples: json['basedOnSamples'] as int,
      source:         json['source']         as String,
    );
  }

  bool get isHistorical => source == 'historical';
}

// ── Stop arrived event ────────────────────────────────────────────────────

/// Payload of the SignalR StopArrived event.
class StopArrivedEvent {
  final int       tripId;
  final int       stopId;
  final DateTime  arrivedAt;
  final int?      delayMinutes;

  const StopArrivedEvent({
    required this.tripId,
    required this.stopId,
    required this.arrivedAt,
    this.delayMinutes,
  });

  factory StopArrivedEvent.fromJson(Map<String, dynamic> json) {
    return StopArrivedEvent(
      tripId:       json['tripId']      as int,
      stopId:       json['stopId']      as int,
      arrivedAt:    DateTime.parse(json['arrivedAt'] as String),
      delayMinutes: json['delayMinutes'] as int?,
    );
  }
}
