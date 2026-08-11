// The backend's Domain/Enums are numeric (byte/int) in C#, but a global
// JsonStringEnumConverter (McvBus.Api Program.cs) serializes ALL of them by
// NAME on the wire — confirmed for TripStatus, BusStatus, and AttendanceStatus
// so far. Model each as a string-union const object (not a TS numeric enum)
// so the value actually matches what the API sends/expects. IncidentType,
// RequestType, RequestStatus, NotificationType, and AbsenceReason below are
// still TS numeric enums and have NOT been verified against a live endpoint
// yet — fix them the same way when their phase is implemented, don't assume
// the numeric values below are correct on the wire.

export const TripStatus = {
  Scheduled: 'Scheduled',
  InProgress: 'InProgress',
  Completed: 'Completed',
  Cancelled: 'Cancelled',
  Stale: 'Stale',
} as const
export type TripStatus = (typeof TripStatus)[keyof typeof TripStatus]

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

export const AttendanceStatus = {
  Unknown: 'Unknown',
  Present: 'Present',
  Absent: 'Absent',
  NotifiedAbsence: 'NotifiedAbsence',
} as const
export type AttendanceStatus = (typeof AttendanceStatus)[keyof typeof AttendanceStatus]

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
