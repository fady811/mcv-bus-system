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

// ── Trip summary (history list) ──────────────────────────────────────────

/// Response element from GET /trips/my — one row per trip.
/// Used for both the driver schedule (Phase 6) and employee trip history
/// (Phase 5); the backend picks the filter (own trips vs. route trips)
/// based on the caller's role.
class TripSummaryDto {
  final int        tripId;
  final int        routeId;
  final String     routeName;
  final int        busId;
  final String     busPlate;
  final int        driverId;
  final String     driverName;
  final String     tripDate;      // "YYYY-MM-DD"
  final DateTime   scheduledStart;
  final DateTime?  actualStart;
  final DateTime?  actualEnd;
  final TripStatus status;

  const TripSummaryDto({
    required this.tripId,
    required this.routeId,
    required this.routeName,
    required this.busId,
    required this.busPlate,
    required this.driverId,
    required this.driverName,
    required this.tripDate,
    required this.scheduledStart,
    this.actualStart,
    this.actualEnd,
    required this.status,
  });

  factory TripSummaryDto.fromJson(Map<String, dynamic> json) {
    return TripSummaryDto(
      tripId:         json['tripId']         as int,
      routeId:        json['routeId']        as int,
      routeName:      json['routeName']      as String,
      busId:          json['busId']          as int,
      busPlate:       json['busPlate']       as String,
      driverId:       json['driverId']       as int,
      driverName:     json['driverName']     as String,
      tripDate:       json['tripDate']       as String,
      scheduledStart: DateTime.parse(json['scheduledStart'] as String),
      actualStart:    json['actualStart'] != null
          ? DateTime.parse(json['actualStart'] as String)
          : null,
      actualEnd:      json['actualEnd'] != null
          ? DateTime.parse(json['actualEnd'] as String)
          : null,
      status:         parseTripStatus(json['status'] as String),
    );
  }

  /// Delay in minutes vs. the schedule. Negative = early, positive = late.
  /// Null until the trip has actually started.
  int? get delayMinutes => actualStart?.difference(scheduledStart).inMinutes;
}

/// Full detail from GET /trips/{id}.
class TripDetailDto {
  final int        tripId;
  final int        routeId;
  final String     routeName;
  final int        busId;
  final String     busPlate;
  final int        driverId;
  final String     driverName;
  final String     tripDate;
  final DateTime   scheduledStart;
  final DateTime?  actualStart;
  final DateTime?  actualEnd;
  final TripStatus status;
  final int?       replacedTripId;
  final String     rowVersion;

  const TripDetailDto({
    required this.tripId,
    required this.routeId,
    required this.routeName,
    required this.busId,
    required this.busPlate,
    required this.driverId,
    required this.driverName,
    required this.tripDate,
    required this.scheduledStart,
    this.actualStart,
    this.actualEnd,
    required this.status,
    this.replacedTripId,
    required this.rowVersion,
  });

  factory TripDetailDto.fromJson(Map<String, dynamic> json) {
    return TripDetailDto(
      tripId:         json['tripId']         as int,
      routeId:        json['routeId']        as int,
      routeName:      json['routeName']      as String,
      busId:          json['busId']          as int,
      busPlate:       json['busPlate']       as String,
      driverId:       json['driverId']       as int,
      driverName:     json['driverName']     as String,
      tripDate:       json['tripDate']       as String,
      scheduledStart: DateTime.parse(json['scheduledStart'] as String),
      actualStart:    json['actualStart'] != null
          ? DateTime.parse(json['actualStart'] as String)
          : null,
      actualEnd:      json['actualEnd'] != null
          ? DateTime.parse(json['actualEnd'] as String)
          : null,
      status:         parseTripStatus(json['status'] as String),
      replacedTripId: json['replacedTripId'] as int?,
      rowVersion:     json['rowVersion']     as String,
    );
  }

  int? get delayMinutes => actualStart?.difference(scheduledStart).inMinutes;
}

TripStatus parseTripStatus(String raw) {
  return switch (raw.toLowerCase()) {
    'scheduled'  => TripStatus.scheduled,
    'inprogress' => TripStatus.inProgress,
    'completed'  => TripStatus.completed,
    'cancelled'  => TripStatus.cancelled,
    'stale'      => TripStatus.stale,
    _            => TripStatus.scheduled,
  };
}

// ── Stop arrival timeline ────────────────────────────────────────────────

/// One row from GET /trips/{id}/arrivals.
/// ⚠ Backend Phase 7 — the endpoint doesn't exist yet (404 until then).
/// Kept for forward-compatibility; TripsApi.getArrivals() returns an empty
/// list on 404 so the UI can show its "not yet available" empty state.
class StopArrivalDto {
  final int      stopId;
  final String   stopName;
  final int      stopOrder;
  final DateTime scheduledTime;
  final DateTime? enteredGeofenceAt;
  final DateTime? arrivedAt;
  final DateTime? leftAt;
  final int?      dwellSeconds;
  final int?      delayMinutes;

  const StopArrivalDto({
    required this.stopId,
    required this.stopName,
    required this.stopOrder,
    required this.scheduledTime,
    this.enteredGeofenceAt,
    this.arrivedAt,
    this.leftAt,
    this.dwellSeconds,
    this.delayMinutes,
  });

  factory StopArrivalDto.fromJson(Map<String, dynamic> json) {
    DateTime? parseOpt(String key) =>
        json[key] != null ? DateTime.parse(json[key] as String) : null;

    return StopArrivalDto(
      stopId:            json['stopId']            as int,
      stopName:          json['stopName']          as String,
      stopOrder:         json['stopOrder']         as int,
      scheduledTime:     DateTime.parse(json['scheduledTime'] as String),
      enteredGeofenceAt: parseOpt('enteredGeofenceAt'),
      arrivedAt:         parseOpt('arrivedAt'),
      leftAt:            parseOpt('leftAt'),
      dwellSeconds:      json['dwellSeconds']  as int?,
      delayMinutes:      json['delayMinutes']  as int?,
    );
  }

  bool get hasArrived => arrivedAt != null;
}

// ── Rating ────────────────────────────────────────────────────────────────

/// Request body for POST /trips/{id}/ratings.
class SubmitRatingBody {
  final int     tripRating;   // 1–5
  final int     driverRating; // 1–5
  final String? comment;

  const SubmitRatingBody({
    required this.tripRating,
    required this.driverRating,
    this.comment,
  });

  Map<String, dynamic> toJson() => {
        'tripRating':   tripRating,
        'driverRating': driverRating,
        if (comment != null && comment!.isNotEmpty) 'comment': comment,
      };
}

// ── Trip lifecycle (driver) ─────────────────────────────────────────────

/// A stop returned in the POST /trips/{id}/start response — used to seed
/// the Active Trip map's geofence markers before any SignalR events arrive.
class TripStopDto {
  final int    stopId;
  final int    stopOrder;
  final double latitude;
  final double longitude;
  final double geofenceRadius;

  const TripStopDto({
    required this.stopId,
    required this.stopOrder,
    required this.latitude,
    required this.longitude,
    required this.geofenceRadius,
  });

  factory TripStopDto.fromJson(Map<String, dynamic> json) {
    return TripStopDto(
      stopId:         json['stopId']         as int,
      stopOrder:      json['stopOrder']      as int,
      latitude:       (json['latitude']       as num).toDouble(),
      longitude:      (json['longitude']      as num).toDouble(),
      geofenceRadius: (json['geofenceRadius'] as num).toDouble(),
    );
  }
}

/// Response from POST /trips/{id}/start.
class TripStartedDto {
  final int             tripId;
  final TripStatus      status;
  final DateTime        actualStart;
  final int?            delayMinutes;
  final String          hubGroup;
  final List<TripStopDto> stops;

  const TripStartedDto({
    required this.tripId,
    required this.status,
    required this.actualStart,
    this.delayMinutes,
    required this.hubGroup,
    required this.stops,
  });

  factory TripStartedDto.fromJson(Map<String, dynamic> json) {
    return TripStartedDto(
      tripId:       json['tripId']      as int,
      status:       parseTripStatus(json['status'] as String),
      actualStart:  DateTime.parse(json['actualStart'] as String),
      delayMinutes: json['delayMinutes'] as int?,
      hubGroup:     json['hubGroup']    as String,
      stops: (json['stops'] as List<dynamic>? ?? [])
          .map((e) => TripStopDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

// ── Attendance (driver) ──────────────────────────────────────────────────

/// One row from GET /trips/{id}/attendance.
class AttendanceRecordDto {
  final int              userId;
  final String           userName;
  final AttendanceStatus status;

  const AttendanceRecordDto({
    required this.userId,
    required this.userName,
    required this.status,
  });

  factory AttendanceRecordDto.fromJson(Map<String, dynamic> json) {
    return AttendanceRecordDto(
      userId:   json['userId']   as int,
      userName: json['userName'] as String,
      status:   parseAttendanceStatus(json['status'] as String),
    );
  }

  AttendanceRecordDto copyWith({AttendanceStatus? status}) {
    return AttendanceRecordDto(userId: userId, userName: userName, status: status ?? this.status);
  }
}

AttendanceStatus parseAttendanceStatus(String raw) {
  return switch (raw.toLowerCase()) {
    'unknown'         => AttendanceStatus.unknown,
    'present'         => AttendanceStatus.present,
    'absent'          => AttendanceStatus.absent,
    'notifiedabsence' => AttendanceStatus.notifiedAbsence,
    _                 => AttendanceStatus.unknown,
  };
}

/// PUT /trips/{id}/attendance body — the backend accepts "Present"/"Absent"/
/// "NotifiedAbsence" (never "Unknown"; there's nothing to set it back to).
String attendanceStatusToJson(AttendanceStatus status) {
  return switch (status) {
    AttendanceStatus.present         => 'Present',
    AttendanceStatus.absent          => 'Absent',
    AttendanceStatus.notifiedAbsence => 'NotifiedAbsence',
    AttendanceStatus.unknown         => 'Present', // unreachable — see UpdateAttendanceBody
  };
}

class UpdateAttendanceBody {
  final Map<int, AttendanceStatus> changes; // userId -> new status

  const UpdateAttendanceBody(this.changes);

  Map<String, dynamic> toJson() => {
        'records': changes.entries
            .map((e) => {'userId': e.key, 'status': attendanceStatusToJson(e.value)})
            .toList(),
      };
}

// ── GPS batch upload (Phase 8) ───────────────────────────────────────────

/// Response from POST /trips/{id}/locations.
/// [geofenceEvents] fire when the bus enters a stop's geofence boundary.
class BatchUploadResult {
  final int                 accepted;
  final int                 duplicates;
  final int                 rejected;
  final List<GeofenceEvent> geofenceEvents;

  const BatchUploadResult({
    required this.accepted,
    required this.duplicates,
    required this.rejected,
    required this.geofenceEvents,
  });

  factory BatchUploadResult.fromJson(Map<String, dynamic> json) {
    return BatchUploadResult(
      accepted:       json['accepted']   as int,
      duplicates:     json['duplicates'] as int,
      rejected:       json['rejected']   as int,
      geofenceEvents: (json['geofenceEvents'] as List<dynamic>? ?? [])
          .map((e) => GeofenceEvent.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

/// A geofence crossing returned inside [BatchUploadResult].
/// [event] is either "Enter" or "Exit".
class GeofenceEvent {
  final int      stopId;
  final String   event; // "Enter" | "Exit"
  final DateTime at;

  const GeofenceEvent({
    required this.stopId,
    required this.event,
    required this.at,
  });

  factory GeofenceEvent.fromJson(Map<String, dynamic> json) {
    return GeofenceEvent(
      stopId: json['stopId'] as int,
      event:  json['event']  as String,
      at:     DateTime.parse(json['at'] as String),
    );
  }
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
