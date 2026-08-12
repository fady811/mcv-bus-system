// All request/response shapes typed from API_Doc.md.
// Import enums where needed but keep integer types on the wire (backend uses numbers).

import type {
  TripStatus,
  BusStatus,
  IncidentType,
  RequestType,
  RequestStatus,
  NotificationType,
  AttendanceStatus,
  AbsenceReason,
} from './enums'

// ── Common ─────────────────────────────────────────────────────────────────

export interface PagedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

/**
 * RFC 7807 Problem Details shape returned by every error response.
 *
 * On a 409 CONCURRENCY_CONFLICT (row version mismatch), the backend puts the
 * diff fields directly on this object — NOT nested under a `conflict` key.
 * Verified live against POST/PUT /trips with a stale If-Match:
 *   { ..., code: "CONCURRENCY_CONFLICT", lastModifiedBy, lastModifiedAt,
 *     currentRowVersion, fields: [{ field, submittedValue, currentValue }] }
 */
export interface ApiError {
  type: string
  title: string
  status: number
  code: string
  errors?: Record<string, string[]>
  /** Populated only when code === 'CONCURRENCY_CONFLICT' */
  lastModifiedBy?: string | null
  lastModifiedAt?: string | null
  currentRowVersion?: string
  fields?: ConcurrencyConflictField[]
}

export interface ConcurrencyConflictField {
  field: string
  submittedValue: unknown
  currentValue: unknown
}

// ── Auth ───────────────────────────────────────────────────────────────────

export interface UserProfile {
  userId: number
  fullName: string
  employeeNumber: string
  role: 'SuperAdmin' | 'Admin' | 'Driver' | 'Employee'
  permissions: string[]
  defaultStopId: number | null
  canSelectOwnRoute: boolean
}

export interface LoginRequest {
  employeeNumber: string
  password: string
  fcmToken?: string
  deviceInfo?: string
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: UserProfile
}

export interface RefreshRequest {
  refreshToken: string
}

export type RefreshResponse = LoginResponse

export interface LogoutRequest {
  refreshToken: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

// ── Users ──────────────────────────────────────────────────────────────────

export interface UserSummary {
  userId: number
  employeeNumber: string
  fullName: string
  phoneNumber: string | null
  role: UserProfile['role']
  isActive: boolean
  lastLoginAt: string | null
}

export interface UserDetail extends UserSummary {
  permissions: string[]
  defaultStopId: number | null
  canSelectOwnRoute: boolean
  createdAt: string
  rowVersion: string
}

export interface CreateUserRequest {
  employeeNumber: string
  fullName: string
  phoneNumber?: string
  roleName: UserProfile['role']
  defaultStopId?: number
  canSelectOwnRoute: boolean
  initialPassword: string
}

export interface UpdateUserRequest {
  fullName: string
  phoneNumber?: string
  roleName: UserProfile['role']
  defaultStopId?: number | null
  canSelectOwnRoute: boolean
  isActive: boolean
}

export interface UserListQuery {
  search?: string
  role?: UserProfile['role']
  isActive?: boolean
  page?: number
  pageSize?: number
}

// Doesn't match the doc's { routeId, routeName, direction } shape at all —
// verified against UserRouteAssignmentDto.cs. No routeName/direction comes
// back; the UI has to resolve those from the Routes list itself (same
// pattern used for RequestDetail in Phase 6).
export interface UserRoute {
  routeId: number
  stopId: number
  assignedByAdmin: boolean
  createdAt: string
}

// The write shape needs a pickup stop per route, not a bare route ID list —
// verified against RouteAssignmentItem/UpdateUserRoutesRequest.cs.
export interface UserRouteAssignmentItem {
  routeId: number
  stopId: number
}

export interface UpdateUserRoutesRequest {
  assignments: UserRouteAssignmentItem[]
}

// ── Permissions ────────────────────────────────────────────────────────────

export interface PermissionItem {
  permissionId: number
  permissionKey: string
  description: string
}

// GET/PUT /users/{id}/permissions both return a bare string[] of permission
// keys, not a {userId, permissionKeys} envelope — verified live against
// PermissionService.GetUserPermissionsAsync/UpdateUserPermissionsAsync,
// which are typed IReadOnlyList<string>.
export type UserPermissions = string[]

export interface UpdateUserPermissionsRequest {
  permissionKeys: string[]
}

// ── Stops ──────────────────────────────────────────────────────────────────

export interface StopDto {
  stopId: number
  stopName: string
  latitude: number
  longitude: number
  geofenceRadius: number
}

export interface SaveStopRequest {
  stopName: string
  latitude: number
  longitude: number
  geofenceRadius: number
}

export interface StopListQuery {
  search?: string
  page?: number
  pageSize?: number
}

// ── Routes ─────────────────────────────────────────────────────────────────

export interface RouteStopItem {
  routeStopId: number
  stopId: number
  stopName: string
  stopOrder: number
  scheduledTime: string  // "HH:mm"
}

export interface RouteSummary {
  routeId: number
  routeName: string
  direction: 1 | 2
  isActive: boolean
}

export interface RouteDetail extends RouteSummary {
  stops: RouteStopItem[]
}

export interface SaveRouteStopItem {
  stopId: number
  stopOrder: number
  scheduledTime: string  // "HH:mm"
}

export interface SaveRouteRequest {
  routeName: string
  direction: 1 | 2
  isActive: boolean
  stops: SaveRouteStopItem[]
}

export interface RouteListQuery {
  search?: string
  direction?: 1 | 2
  isActive?: boolean
  page?: number
  pageSize?: number
}

// ── Buses ──────────────────────────────────────────────────────────────────

export interface BusDto {
  busId: number
  plateNumber: string
  capacity: number
  isBackup: boolean
  status: BusStatus
  createdAt: string
}

export interface SaveBusRequest {
  plateNumber: string
  capacity: number
  isBackup: boolean
  status: BusStatus
}

export interface PatchBusStatusRequest {
  status: BusStatus
  note?: string
}

export interface BusListQuery {
  status?: BusStatus
  isBackup?: boolean
  search?: string
  page?: number
  pageSize?: number
}

// ── Trips ──────────────────────────────────────────────────────────────────

export interface TripSummary {
  tripId: number
  routeId: number
  routeName: string
  busId: number
  busPlate: string
  driverId: number
  driverName: string
  tripDate: string       // "YYYY-MM-DD"
  scheduledStart: string // ISO 8601
  actualStart: string | null
  actualEnd: string | null
  status: TripStatus
}

export interface TripDetail extends TripSummary {
  replacedTripId: number | null
  rowVersion: string
}

export interface CreateTripRequest {
  routeId: number
  busId: number
  driverId: number
  tripDate: string
  scheduledStart: string
}

export type UpdateTripRequest = CreateTripRequest

export interface BulkScheduleRequest {
  routeId: number
  busId: number
  driverId: number
  startDate: string
  endDate: string
  daysOfWeek: number[]   // 0=Sun, 1=Mon … 6=Sat
  departureTime: string  // "HH:mm"
  skipDates?: string[]
}

export interface BulkScheduleSkip {
  date: string
  reason: string
}

export interface BulkScheduleResponse {
  created: number
  skipped: BulkScheduleSkip[]
}

export interface StartTripRequest {
  latitude: number
  longitude: number
  startedAt: string
}

export interface StartTripStopInfo {
  stopId: number
  stopOrder: number
  latitude: number
  longitude: number
  geofenceRadius: number
}

export interface StartTripResponse {
  tripId: number
  status: TripStatus
  actualStart: string
  delayMinutes: number
  hubGroup: string
  stops: StartTripStopInfo[]
}

export interface EndTripRequest {
  latitude: number
  longitude: number
  endedAt: string
}

export interface ReplaceTripRequest {
  busId: number
  driverId: number
  reason: string
  incidentId?: number
}

export interface ForceEndTripRequest {
  reason: string
  actualEnd: string
}

export interface TripListQuery {
  date?: string
  from?: string
  to?: string
  routeId?: number
  driverId?: number
  busId?: number
  status?: TripStatus
  page?: number
  pageSize?: number
}

// ── GPS / Live Tracking ────────────────────────────────────────────────────

export interface TripLocationDto {
  locationId: number
  clientPointId: string
  latitude: number
  longitude: number
  speed: number | null
  heading: number | null
  accuracyMeters: number | null
  batteryLevel: number | null
  recordedAt: string
}

export interface LiveTripDto {
  tripId: number
  routeId: number
  routeName: string
  busPlate: string
  driverName: string
  delayMinutes: number
  latestPosition: TripLocationDto | null
}

// ── Attendance & Ratings ───────────────────────────────────────────────────

export interface AttendanceRecord {
  userId: number
  userName: string
  status: AttendanceStatus
}

export interface UpdateAttendanceRecord {
  userId: number
  status: AttendanceStatus
}

export interface UpdateAttendanceRequest {
  records: UpdateAttendanceRecord[]
}

export interface RatingComment {
  userId: number
  tripRating: number
  driverRating: number
  comment: string | null
  createdAt: string
}

export interface TripRatingsResponse {
  averageTripRating: number
  averageDriverRating: number
  totalRatings: number
  comments: RatingComment[]
}

export interface DriverRatingSummary {
  averageDriverRating: number
  totalRatings: number
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>
}

// ── Trip Stop Arrivals (Phase 7 — not yet available) ───────────────────────

export interface TripStopArrival {
  stopId: number
  stopName: string
  stopOrder: number
  scheduledTime: string
  enteredGeofenceAt: string | null
  arrivedAt: string | null
  leftAt: string | null
  dwellSeconds: number | null
  delayMinutes: number | null
}

export interface EtaResponse {
  etaMinutes: number
  confidence: 'historical' | 'routing'
  basedOnSamples: number
  source: 'historical' | 'routing'
}

// ── Incidents ──────────────────────────────────────────────────────────────

// IncidentSummaryDto and IncidentDetailDto are identical on the wire except
// Detail adds busPlate — verified against IncidentDtos.cs. The summary list
// endpoint already returns latitude/longitude/resolvedBy/etc, not just the
// detail endpoint, despite what the doc's "Response 200" shape for GET
// /incidents implies.
export interface IncidentSummary {
  incidentId: number
  tripId: number
  routeId: number
  routeName: string
  driverId: number
  driverName: string
  incidentType: IncidentType
  severity: 1 | 2 | 3 | 4 | 5
  description: string | null
  latitude: number | null
  longitude: number | null
  reportedAt: string
  isResolved: boolean
  resolvedBy: number | null
  resolvedByName: string | null
  resolvedAt: string | null
  resolutionNotes: string | null
}

export interface IncidentDetail extends IncidentSummary {
  busPlate: string
}

export interface CreateIncidentRequest {
  incidentType: IncidentType
  severity: 1 | 2 | 3 | 4 | 5
  description?: string
  latitude?: number
  longitude?: number
}

export interface ResolveIncidentRequest {
  resolutionNotes: string
}

export interface IncidentListQuery {
  isResolved?: boolean
  severity?: 1 | 2 | 3 | 4 | 5
  from?: string
  to?: string
  routeId?: number
  page?: number
  pageSize?: number
}

// ── Requests ───────────────────────────────────────────────────────────────

export interface RequestDto {
  requestId: number
  userId: number
  employeeName: string
  requestType: RequestType
  targetDate: string
  reason: string | null
  status: RequestStatus
  reviewedBy: number | null
  reviewedByName: string | null
  reviewedAt: string | null
  adminNote: string | null
  createdAt: string
  rowVersion: string | null
  // Type-specific fields (populated based on requestType). Note:
  // requestedStopId does double duty — it's RouteChange's stop OR
  // TemporaryStopChange's target stop, collapsed into one field by the
  // backend's MapDto (RouteChange?.RequestedStopId ?? StopChange?.RequestedStopId).
  // There is no separate targetStopId on the read side, only on the
  // write side (CreateRequestRequest) — don't look for one here.
  requestedRouteId: number | null
  requestedStopId: number | null
  absenceReason: AbsenceReason | null
  expectedArrivalTime: string | null
}

export interface CreateRequestRequest {
  requestType: RequestType
  targetDate: string
  reason?: string
  requestedRouteId?: number
  requestedStopId?: number
  absenceReason?: AbsenceReason
  expectedArrivalTime?: string
  targetStopId?: number
}

export interface ReviewRequestBody {
  adminNote?: string
}

export interface RejectRequestBody {
  adminNote: string  // required for rejections
}

export interface BulkReviewRequest {
  requestIds: number[]
  decision: 'Approve' | 'Reject'
  adminNote: string
}

export interface BulkReviewItem {
  requestId: number
  success: boolean
  error: string | null
}

export interface BulkReviewResponse {
  items: BulkReviewItem[]
}

export interface RequestListQuery {
  status?: RequestStatus
  requestType?: RequestType
  routeId?: number
  date?: string
  search?: string
  page?: number
  pageSize?: number
}

export interface PendingCountResponse {
  count: number
}

// ── Notifications ──────────────────────────────────────────────────────────

export interface NotificationItem {
  notificationId: number
  notificationType: NotificationType
  title: string
  body: string
  relatedEntityType: 'Trip' | 'Request' | 'Incident' | null
  relatedEntityId: number | null
  isRead: boolean
  createdAt: string
}

export interface UnreadCountResponse {
  count: number
}

// Backend validator accepts exactly: "AllUsers" | "Route" | "Trip" | "Role"
// Verified against BroadcastRequestValidator.cs
export interface BroadcastRequest {
  title: string
  body: string
  targetType: 'AllUsers' | 'Route' | 'Trip' | 'Role'
  targetId?: number
}

export interface BroadcastResponse {
  recipientCount: number
}

export interface NotificationListQuery {
  isRead?: boolean
  type?: NotificationType
  page?: number
  pageSize?: number
}

// ── Reports ────────────────────────────────────────────────────────────────

export interface RouteOnTimeRate {
  routeId: number
  routeName: string
  onTimeRate: number
  avgDelayMinutes: number
}

export interface PunctualityReport {
  totalTrips: number
  onTimeTrips: number
  onTimeRate: number
  averageDelayMinutes: number
  byRoute: RouteOnTimeRate[]
}

export interface StopDelayBreakdown {
  stopId: number
  stopName: string
  avgDelayMinutes: number
}

export interface RouteReport {
  routeId: number
  routeName: string
  totalTrips: number
  onTimeRate: number
  byStop: StopDelayBreakdown[]
}

export interface DriverReport {
  driverId: number
  driverName: string
  totalTrips: number
  onTimeRate: number
  averageDelayMinutes: number
  incidentCount: number
  averageRating: number
}

export interface AttendanceGroup {
  groupKey: string
  present: number
  absent: number
  notifiedAbsence: number
}

export interface AttendanceReport {
  totalRecords: number
  presentCount: number
  absentCount: number
  notifiedAbsenceCount: number
  attendanceRate: number
  groups: AttendanceGroup[]
}

export interface IncidentsByType {
  type: string
  count: number
}

export interface IncidentsBySeverity {
  severity: number
  count: number
}

export interface IncidentReport {
  totalIncidents: number
  openIncidents: number
  meanTimeToResolutionMinutes: number
  byType: IncidentsByType[]
  bySeverity: IncidentsBySeverity[]
}

// ── Dashboard ──────────────────────────────────────────────────────────────

export interface DashboardSummary {
  activeTrips: number
  delayedTrips: number
  openIncidents: number
  pendingRequests: number
  busesAvailable: number
  busesOnTrip: number
  busesUnderMaintenance: number
  todayOnTimeRate: number
  averageRatingLast7Days: number
}

export interface DashboardAlert {
  alertType: 'StaledTrip' | 'DelayAlert' | 'OpenIncident'
  tripId: number | null
  incidentId: number | null
  message: string
  createdAt: string
}

// ── Audit Logs ─────────────────────────────────────────────────────────────

export interface AuditLogItem {
  id: number
  userId: number | null
  userName: string | null
  action: 'Create' | 'Update' | 'Delete'
  entity: string
  entityId: string
  oldValues: string | null   // JSON string
  newValues: string | null   // JSON string
  ipAddress: string | null
  createdAt: string
}

export interface AuditLogQuery {
  userId?: number
  entity?: string
  entityId?: string
  action?: 'Create' | 'Update' | 'Delete'
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

// ── Settings ───────────────────────────────────────────────────────────────

export interface SystemSettings {
  delayAlertThresholdMinutes: number
  defaultGeofenceRadius: number
  locationIntervalSeconds: number
  ratingWindowHours: number
  etaCacheSeconds: number
}

export type UpdateSettingsRequest = Partial<SystemSettings>

// ── Health ─────────────────────────────────────────────────────────────────

export interface JobStatus {
  jobName: string
  lastRunAt: string
  succeeded: boolean
  message: string
}
