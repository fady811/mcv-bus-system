// All enums match the backend Domain/Enums exactly — values are integers from the API doc.
// Never use magic numbers in the UI; always reference these.

export enum TripStatus {
  Scheduled = 0,
  InProgress = 1,
  Completed = 2,
  Cancelled = 3,
  Stale = 4,
}

// BusStatus is NOT a numeric enum on the wire — the backend serializes all
// enums by name via a global JsonStringEnumConverter (see McvBus.Api
// Program.cs). Model it as a string union, not a TS numeric enum.
export const BusStatus = {
  Available: 'Available',
  OnTrip: 'OnTrip',
  Maintenance: 'Maintenance',
  OutOfService: 'OutOfService',
} as const
export type BusStatus = (typeof BusStatus)[keyof typeof BusStatus]

export enum IncidentType {
  Breakdown = 1,
  Accident = 2,
  Traffic = 3,
  Other = 4,
}

export enum RequestType {
  RouteChange = 1,
  Absence = 2,
  LateArrival = 3,
  TemporaryStopChange = 4,
}

export enum RequestStatus {
  Pending = 0,
  Approved = 1,
  Rejected = 2,
  Cancelled = 3,
}

export enum NotificationType {
  Arrival = 1,
  Delay = 2,
  Incident = 3,
  Approval = 4,
  Reminder = 5,
  Broadcast = 6,
}

export enum AbsenceReason {
  Sick = 1,
  Personal = 2,
  Other = 3,
}

export enum AttendanceStatus {
  Unknown = 0,
  Present = 1,
  Absent = 2,
  NotifiedAbsence = 3,
}

// ── Display label maps ──────────────────────────────────────────────────────
// as const so TypeScript treats values as literal strings, not just string

export const TRIP_STATUS_LABELS = {
  [TripStatus.Scheduled]: 'Scheduled',
  [TripStatus.InProgress]: 'In Progress',
  [TripStatus.Completed]: 'Completed',
  [TripStatus.Cancelled]: 'Cancelled',
  [TripStatus.Stale]: 'Stale',
} as const

export const BUS_STATUS_LABELS = {
  [BusStatus.Available]: 'Available',
  [BusStatus.OnTrip]: 'On Trip',
  [BusStatus.Maintenance]: 'Maintenance',
  [BusStatus.OutOfService]: 'Out of Service',
} as const

export const INCIDENT_TYPE_LABELS = {
  [IncidentType.Breakdown]: 'Breakdown',
  [IncidentType.Accident]: 'Accident',
  [IncidentType.Traffic]: 'Heavy Traffic',
  [IncidentType.Other]: 'Other',
} as const

export const REQUEST_TYPE_LABELS = {
  [RequestType.RouteChange]: 'Route Change',
  [RequestType.Absence]: 'Absence',
  [RequestType.LateArrival]: 'Late Arrival',
  [RequestType.TemporaryStopChange]: 'Stop Change',
} as const

export const REQUEST_STATUS_LABELS = {
  [RequestStatus.Pending]: 'Pending',
  [RequestStatus.Approved]: 'Approved',
  [RequestStatus.Rejected]: 'Rejected',
  [RequestStatus.Cancelled]: 'Cancelled',
} as const

export const NOTIFICATION_TYPE_LABELS = {
  [NotificationType.Arrival]: 'Arrival',
  [NotificationType.Delay]: 'Delay',
  [NotificationType.Incident]: 'Incident',
  [NotificationType.Approval]: 'Approval',
  [NotificationType.Reminder]: 'Reminder',
  [NotificationType.Broadcast]: 'Broadcast',
} as const

export const ATTENDANCE_STATUS_LABELS = {
  [AttendanceStatus.Unknown]: 'Unknown',
  [AttendanceStatus.Present]: 'Present',
  [AttendanceStatus.Absent]: 'Absent',
  [AttendanceStatus.NotifiedAbsence]: 'Notified Absence',
} as const
