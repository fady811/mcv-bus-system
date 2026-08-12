// All domain enums — values match integer codes stored by the backend.
// camelCase values per Flutter/Dart convention.

enum TripStatus {
  scheduled,   // 0
  inProgress,  // 1
  completed,   // 2
  cancelled,   // 3
  stale,       // 4
}

enum BusStatus {
  available,        // 0
  onTrip,           // 1
  underMaintenance, // 2
  retired,          // 3
}

enum RequestType {
  routeChange,           // 1
  absence,               // 2
  lateArrival,           // 3
  temporaryStopChange,   // 4
}

enum RequestStatus {
  pending,   // 0
  approved,  // 1
  rejected,  // 2
  cancelled, // 3
}

enum IncidentType {
  breakdown, // 0
  accident,  // 1
  traffic,   // 2
  other,     // 3
}

enum IncidentSeverity {
  minor,    // 1
  low,      // 2
  moderate, // 3
  high,     // 4
  critical, // 5
}

enum AttendanceStatus {
  unknown,          // 0
  present,          // 1
  absent,           // 2
  notifiedAbsence,  // 3
}

enum AbsenceReason {
  sick,      // 0
  personal,  // 1
  other,     // 2
}

/// Values match the `notificationType` string returned by the API.
enum NotificationType {
  arrival,   // "Arrival"  — green
  delay,     // "Delay"    — amber
  incident,  // "Incident" — red
  approval,  // "Approval" — blue
  reminder,  // "Reminder" — grey
  broadcast, // "Broadcast"— purple
}

/// User roles sent by the backend in the login response.
enum UserRole {
  employee,
  driver,
  admin,
  superAdmin;

  static UserRole fromString(String raw) {
    return switch (raw.toLowerCase()) {
      'employee'   => UserRole.employee,
      'driver'     => UserRole.driver,
      'admin'      => UserRole.admin,
      'superadmin' => UserRole.superAdmin,
      _            => UserRole.employee,
    };
  }
}
