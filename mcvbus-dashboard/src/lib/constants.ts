// Application-wide constants. Import from here, never hard-code values inline.

/** localStorage key for the refresh token (access token lives in Zustand memory only) */
export const REFRESH_TOKEN_KEY = 'mcvbus_rt'

/** Vite exposes env vars with VITE_ prefix */
export const API_URL = import.meta.env.VITE_API_URL as string
export const HUB_URL = import.meta.env.VITE_HUB_URL as string

/**
 * MapLibre GL style URL — CARTO Dark Matter GL vector tiles.
 *
 * Free, no API key, full OpenStreetMap data: streets, Arabic labels, POIs.
 * Dark theme that matches the dashboard palette.  Same tile network used by
 * the Flutter mobile app (raster variant).
 *
 * To swap styles, set VITE_MAP_STYLE in .env.local to any MapLibre style
 * JSON URL.  An empty/missing var, or the old placeholder demotiles URL, both
 * fall through to the CARTO default below.
 */
const _DEMO_TILES = 'https://demotiles.maplibre.org/style.json'
const _env = import.meta.env.VITE_MAP_STYLE as string | undefined
export const MAP_STYLE: string =
  _env && _env !== _DEMO_TILES
    ? _env
    : 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'

/** Default pagination page size */
export const DEFAULT_PAGE_SIZE = 20

/** Access token lifetime in milliseconds (5 min — matches backend JWT setting) */
export const ACCESS_TOKEN_TTL_MS = 5 * 60 * 1000

/** API endpoint path fragments — build full URLs from API_URL + these */
export const API = {
  // Auth
  AUTH_LOGIN: '/auth/login',
  AUTH_REFRESH: '/auth/refresh',
  AUTH_LOGOUT: '/auth/logout',
  AUTH_ME: '/auth/me',
  AUTH_CHANGE_PASSWORD: '/auth/change-password',

  // Users
  USERS: '/users',
  USER_BY_ID: (id: number) => `/users/${id}`,
  USER_PERMISSIONS: (id: number) => `/users/${id}/permissions`,
  USER_ROUTES: (id: number) => `/users/${id}/routes`,
  // No dedicated activate/deactivate endpoints exist on the backend — that
  // dropped USER_DEACTIVATE/USER_REACTIVATE pair pointed at routes that were
  // never implemented. Toggle isActive via PUT /users/{id} instead.

  // Permissions
  PERMISSIONS_CATALOG: '/permissions',

  // Stops
  STOPS: '/stops',
  STOP_BY_ID: (id: number) => `/stops/${id}`,

  // Routes
  ROUTES: '/routes',
  ROUTE_BY_ID: (id: number) => `/routes/${id}`,

  // Buses
  BUSES: '/buses',
  BUS_BY_ID: (id: number) => `/buses/${id}`,
  BUS_STATUS: (id: number) => `/buses/${id}/status`,
  BUSES_AVAILABLE: '/buses/available',

  // Trips
  TRIPS: '/trips',
  TRIPS_STALE: '/trips/stale',
  TRIP_BY_ID: (id: number) => `/trips/${id}`,
  TRIPS_BULK: '/trips/bulk',
  TRIP_START: (id: number) => `/trips/${id}/start`,
  TRIP_END: (id: number) => `/trips/${id}/end`,
  TRIP_REPLACE: (id: number) => `/trips/${id}/replace`,
  TRIP_FORCE_END: (id: number) => `/trips/${id}/force-end`,
  TRIP_ATTENDANCE: (id: number) => `/trips/${id}/attendance`,
  TRIP_RATINGS: (id: number) => `/trips/${id}/ratings`,
  TRIP_LOCATIONS: (id: number) => `/trips/${id}/locations`,
  TRIP_LOCATION_LATEST: (id: number) => `/trips/${id}/location/latest`,
  // NOT yet implemented on the backend (confirmed against TripsController —
  // no /arrivals or /eta route exists) — matches Dashboard_Tasks.md's own
  // "⚠ backend Phase 7 — not yet available" flag on these two. Kept as
  // placeholders so Phase 7 frontend work doesn't need new constants; the
  // shapes below are best-guess from the doc and unverified against a real
  // response, unlike everything else in this object.
  TRIP_STOPS: (id: number) => `/trips/${id}/stops`,
  TRIP_ETA: (id: number, stopId: number) => `/trips/${id}/eta/${stopId}`,
  TRACKING_LIVE: '/tracking/live', // admin map feed — all active trips

  // Incidents
  INCIDENTS: '/incidents',
  INCIDENT_BY_ID: (id: number) => `/incidents/${id}`,
  INCIDENT_RESOLVE: (id: number) => `/incidents/${id}/resolve`,

  // Requests
  REQUESTS: '/requests',
  REQUEST_BY_ID: (id: number) => `/requests/${id}`,
  REQUEST_APPROVE: (id: number) => `/requests/${id}/approve`,
  REQUEST_REJECT: (id: number) => `/requests/${id}/reject`,
  REQUESTS_BULK_REVIEW: '/requests/bulk-review',
  REQUESTS_PENDING_COUNT: '/requests/pending-count',

  // Notifications
  NOTIFICATIONS: '/notifications',
  NOTIFICATION_READ: (id: number) => `/notifications/${id}/read`,
  NOTIFICATIONS_READ_ALL: '/notifications/read-all',
  NOTIFICATIONS_UNREAD_COUNT: '/notifications/unread-count',
  NOTIFICATIONS_BROADCAST: '/notifications/broadcast',

  // Reports
  REPORTS_PUNCTUALITY: '/reports/punctuality',
  REPORTS_ROUTE: (id: number) => `/reports/routes/${id}`,
  REPORTS_DRIVER: (id: number) => `/reports/drivers/${id}`,
  REPORTS_ATTENDANCE: '/reports/attendance',
  REPORTS_INCIDENTS: '/reports/incidents',

  // Dashboard
  DASHBOARD_SUMMARY: '/dashboard/summary',
  DASHBOARD_ALERTS: '/dashboard/alerts',
  // Real route is /drivers/{id}/rating-summary — verified against
  // DriversController.cs. The old constant pointed at /drivers/{id}/ratings,
  // which doesn't exist.
  DRIVER_RATING_SUMMARY: (id: number) => `/drivers/${id}/rating-summary`,

  // Audit Logs
  AUDIT_LOGS: '/audit-logs',

  // Settings
  SETTINGS: '/settings',

  // Health
  HEALTH_JOBS: '/health/jobs',
} as const

/**
 * Permission keys — must match backend `McvBus.Domain.Constants.PermissionKeys`
 * exactly (they're issued as JWT `perm` claims and checked verbatim). There is
 * one permission per resource, not a separate view/manage split.
 */
export const PERMISSIONS = {
  ManageUsers: 'ManageUsers',
  ManageBuses: 'ManageBuses',
  ManageRoutes: 'ManageRoutes',
  ScheduleTrips: 'ScheduleTrips',
  ApproveRequests: 'ApproveRequests',
  HandleIncidents: 'HandleIncidents',
  ViewReports: 'ViewReports',
  ViewLiveMap: 'ViewLiveMap',
  BroadcastNotify: 'BroadcastNotify',
  ManagePermissions: 'ManagePermissions',
  ViewAuditLogs: 'ViewAuditLogs',
} as const
