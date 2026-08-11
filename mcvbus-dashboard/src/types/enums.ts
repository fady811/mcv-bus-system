// The backend's Domain/Enums are numeric (byte/int) in C#, but a global
// JsonStringEnumConverter (McvBus.Api Program.cs) serializes ALL of them by
// NAME on the wire — confirmed for TripStatus, BusStatus, AttendanceStatus,
// RequestType, RequestStatus, AbsenceReason, and IncidentType so far (7 for 7
// checked — assume every enum in this file has the same bug until verified).
// Model each as a string-union const object (not a TS numeric enum) so the
// value actually matches what the API sends/expects. NotificationType below
// is still a TS numeric enum and has NOT been verified against a live
// endpoint yet — fix it the same way when its phase is implemented.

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

export const IncidentType = {
  Breakdown: 'Breakdown',
  Accident: 'Accident',
  Traffic: 'Traffic',
  Other: 'Other',
} as const
export type IncidentType = (typeof IncidentType)[keyof typeof IncidentType]

export const RequestType = {
  RouteChange: 'RouteChange',
  Absence: 'Absence',
  LateArrival: 'LateArrival',
  TemporaryStopChange: 'TemporaryStopChange',
} as const
export type RequestType = (typeof RequestType)[keyof typeof RequestType]

export const RequestStatus = {
  Pending: 'Pending',
  Approved: 'Approved',
  Rejected: 'Rejected',
  Cancelled: 'Cancelled',
} as const
export type RequestStatus = (typeof RequestStatus)[keyof typeof RequestStatus]

export enum NotificationType {
  Arrival = 1,
  Delay = 2,
  Incident = 3,
  Approval = 4,
  Reminder = 5,
  Broadcast = 6,
}

export const AbsenceReason = {
  Sick: 'Sick',
  Personal: 'Personal',
  Other: 'Other',
} as const
export type AbsenceReason = (typeof AbsenceReason)[keyof typeof AbsenceReason]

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

export const ABSENCE_REASON_LABELS = {
  [AbsenceReason.Sick]: 'Sick',
  [AbsenceReason.Personal]: 'Personal',
  [AbsenceReason.Other]: 'Other',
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
