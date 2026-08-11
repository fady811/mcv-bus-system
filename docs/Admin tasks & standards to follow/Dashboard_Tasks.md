# Admin Dashboard — Implementation Tasks
## MCV Smart Bus System (React)

**Base URL:** `http://localhost:5297/api/v1`
**Real-time:** SignalR at `ws://localhost:5297/hubs/tracking`
**Users:** Admin · SuperAdmin

---

## Phase 0 — Project Setup ✅

- [x] Create Vite + React 18 + TypeScript project `mcvbus-dashboard`
- [x] Install: `tailwindcss`, `shadcn/ui`, `@tanstack/react-query`, `zustand`, `axios`, `react-router-dom v6`, `maplibre-gl`, `react-map-gl`, `@microsoft/signalr`, `recharts`, `react-hook-form`, `zod`, `date-fns`, `lucide-react`
- [x] Configure Tailwind dark mode (`class` strategy) + CSS variable theme
- [x] Set up shadcn/ui base components
- [x] Create `.env`: `VITE_API_URL`, `VITE_HUB_URL`, `VITE_MAP_STYLE`
- [x] Create folder structure per plan: `src/api/`, `src/features/`, `src/components/`, `src/store/`, `src/hooks/`, `src/types/`
- [x] Create `src/types/enums.ts` — all enums (TripStatus, RequestStatus, IncidentSeverity, BusStatus, etc.)
- [x] Create `src/types/api.types.ts` — all request/response interfaces from API doc
- [x] Create `src/api/client.ts` — Axios instance, request interceptor (attach Bearer), response interceptor (silent refresh with Promise lock)
- [x] Create `src/store/auth.store.ts` (Zustand) — `{ user, accessToken, setTokens, logout }`
- [x] Create `src/store/ui.store.ts` (Zustand) — `{ alerts[], pendingRequestCount, unreadNotifCount, activeTripsCount, openIncidentsCount }`
- [x] Token strategy: access token in Zustand memory only, refresh token in `localStorage` key `mcvbus_rt`
- [x] App boot: read `localStorage` → `POST /auth/refresh` → store token or redirect to `/login`
- [x] Set up `react-router-dom` with all routes declared + `ProtectedRoute` guards

---

## Phase 1 — Shared Components ✅

- [x] `GlassCard` — `bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl`
- [x] `StatusChip` — single source for TripStatus / RequestStatus / IncidentSeverity / BusStatus colors
- [x] `LivePulseRing` — CSS `@keyframes` pulse, colors: green/amber/red
- [x] `PagedTable` — generic sortable paginated table with CSV export trigger and selectable rows
- [x] `ConfirmDialog` — wraps shadcn `AlertDialog`, destructive variant
- [x] `ProtectedRoute` — reads `authStore`, checks permission key or role, redirects on fail
- [x] `NotificationBell` — unread count badge + dropdown (10 latest), "mark all read"
- [x] `SignalRProvider` — context holding `HubConnection`, registers all 11 event handlers
- [x] `AppShell` — sidebar (240 px) + topbar + `<Outlet>`
- [x] `Sidebar` — nav links filtered by user permissions, active state in amber
- [x] `TopBar` — page title, `NotificationBell`, user avatar menu, SignalR offline banner
- [x] `usePagination` hook — URL-synced page/pageSize/sortBy/sortDir
- [x] `usePermission` hook — `hasPermission(key)` + `isSuperAdmin()`
- [x] `useRowVersion` hook — caches `rowVersion` per entity for `If-Match` headers

---

## Phase 2 — Auth ✅

### API Calls

- [x] `POST /auth/login` → store tokens, start SignalR, navigate to `/`
  - **Request:** `{ employeeNumber: string ✱, password: string ✱, fcmToken?: string, deviceInfo?: string }`
  - **Response 200:** `{ accessToken, refreshToken, expiresIn: 300, user: { userId, fullName, employeeNumber, role, permissions[], defaultStopId, canSelectOwnRoute } }`
  - **Use:** Store `accessToken` in Zustand memory, `refreshToken` in `localStorage` key `mcvbus_rt`. Verify `user.role` is `Admin` or `SuperAdmin` — reject Driver/Employee logins with client-side message. Save `user` to `authStore`. Start SignalR connection. Navigate to `/`.
  - **Errors:**
    - `403 FORBIDDEN` → code `INVALID_CREDENTIALS`: "Invalid employee number or password" (inline under form). Code `ACCOUNT_DEACTIVATED`: "Your account has been deactivated."
    - `422 VALIDATION_ERROR` → show field-level errors from `errors` object
    - `429 RATE_LIMITED` → "Too many attempts. Try again in N minutes." (parse `Retry-After` header, show countdown)
  - **Side effects:** Navigate → `/` · Start SignalR · Call `SubscribeToAdminFeed()` via SignalR

- [x] `POST /auth/refresh` → called by Axios interceptor on 401
  - **Request:** `{ refreshToken: string ✱ }` — from `localStorage`
  - **Response 200:** `{ accessToken, refreshToken, expiresIn: 300, user: { ... } }`
  - **Use:** Replace both tokens. Use a Promise lock so concurrent 401s only trigger one refresh. Update `authStore.user`.
  - **Errors:**
    - `401 UNAUTHORIZED` → refresh token expired/revoked. Clear `localStorage` + Zustand → navigate to `/login`.
  - **Side effects:** Retry all queued failed requests with the new access token

- [x] `POST /auth/logout` → clear tokens, stop SignalR, navigate to `/login`
  - **Request:** `{ refreshToken: string ✱ }`
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Errors:**
    - `401` → token expired. Proceed with local cleanup anyway.
  - **Side effects:** Clear `localStorage` `mcvbus_rt` · Clear Zustand `authStore` · Disconnect SignalR · Navigate → `/login`

- [x] `GET /auth/me` → reload user on boot
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ userId, fullName, employeeNumber, role, permissions[], defaultStopId, canSelectOwnRoute }`
  - **Use:** Called after successful token refresh on app boot. Refresh `authStore.user`.
  - **Side effects:** Update auth store with fresh user + permission data

- [x] `POST /auth/change-password` → change the authenticated admin's password
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ currentPassword: string ✱, newPassword: string ✱ }`
  - **Response:** `204 No Content`
  - **Use:** Accessible from the user avatar dropdown menu → "Change Password" option. All other sessions are logged out server-side.
  - **Errors:**
    - `401 UNAUTHORIZED` → token expired during form fill. Trigger refresh.
    - `422 VALIDATION_ERROR` → "Current password is incorrect" or "New password must be at least 8 characters" (from `errors` object)
  - **Side effects:** Toast "Password changed successfully" · Clear form fields

### Screen: Login (`/login`)

- [x] Full-viewport dark background with animated SVG bus route lines
- [x] Centered glass card: MCV logo, employee number + password fields
- [x] Amber "Sign In" button with loading spinner
- [x] `INVALID_CREDENTIALS` → inline error under password field
- [x] `ACCOUNT_DEACTIVATED` → banner error above form
- [x] 429 → "Too many attempts. Try again in N minutes." (parse `Retry-After`)
- [x] On success → `SubscribeToAdminFeed()` via SignalR

### User Avatar Menu

- [x] Dropdown from top bar: user name, role badge, "Change Password", "Logout"
- [x] Change Password → modal with current + new password fields → `POST /auth/change-password`

---

## Phase 3 — Dashboard Home (`/`) ✅

**Permission:** `ViewLiveMap`

### API Calls

- [x] `GET /dashboard/summary` → 9 KPI metrics
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ activeTrips, delayedTrips, openIncidents, pendingRequests, busesAvailable, busesOnTrip, busesUnderMaintenance, todayOnTimeRate, averageRatingLast7Days }`
  - **Use:** Populate the 9 `GlassCard` KPI tiles. `todayOnTimeRate` is 0–1 (display as percentage). `averageRatingLast7Days` is 1.0–5.0 (display with one decimal + star icon).
  - **Errors:**
    - `403 FORBIDDEN` → missing `ViewLiveMap` permission. Redirect to a "no permission" page.
  - **Side effects:** None — display only

- [x] `GET /dashboard/alerts` → catch up on missed SignalR alerts
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `[{ alertType, tripId, incidentId, message, createdAt }]`
  - **Use:** Populate the `AlertBanner`. `alertType` values: `"StaledTrip"`, `"DelayAlert"`, `"OpenIncident"`. Called on page mount to backfill alerts that fired before the SignalR connection was established.
  - **Side effects:** Add alerts to `uiStore.alerts`

- [x] `GET /tracking/live` → all active trips with latest positions (for map)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `[{ tripId, routeId, routeName, busPlate, driverName, delayMinutes, latestPosition: { locationId, clientPointId, latitude, longitude, speed, heading, accuracyMeters, batteryLevel, recordedAt } }]`
  - **Use:** Place one amber pulsing marker per trip on the map at `latestPosition.latitude/longitude`. Show `busPlate` and `driverName` in marker tooltip. Colour-code by delay: green ≤ 0, amber 1–10, red > 10.
  - **Side effects:** Populate map markers

### SignalR Events

- [x] `DelayAlert` → `uiStore.addAlert()` + amber alert card
  - **Payload:** `{ tripId, routeName, delayMinutes, stopName }`
  - **Action:** Add to alert banner. Show toast: "Route {routeName} delayed {delayMinutes} min at {stopName}".
- [x] `IncidentReported` → `uiStore.incrementOpenIncidents()` + toast + audio if severity ≥ 3
  - **Payload:** `{ incidentId, tripId, routeName, incidentType, severity, description }`
  - **Action:** Toast with severity colour. If severity ≥ 3 (High/Critical): play audio alert. Update `openIncidents` KPI.
- [x] `TripStarted` → `uiStore.incrementActiveTrips()` + invalidate trips query
  - **Payload:** `{ tripId, routeName, driverName, busPlate }`
  - **Action:** Add marker to map. Increment `activeTrips` KPI. Invalidate `GET /trips` query.
- [x] `TripEnded` → `uiStore.decrementActiveTrips()`
  - **Payload:** `{ tripId, actualEnd }`
  - **Action:** Remove marker from map. Decrement `activeTrips` KPI.
- [x] `TripStale` → `uiStore.addAlert()` with stale type
  - **Payload:** `{ tripId, routeName, lastSeenAt }`
  - **Action:** Add amber alert: "Trip on {routeName} — signal lost". Change marker to grey/pulsing.
- [x] `TripAutoClosed` → decrement active trips + toast
  - **Payload:** `{ tripId, closedAt }`
  - **Action:** Remove marker. Toast "Trip auto-closed due to signal loss". Decrement `activeTrips`.
- [x] `RequestSubmitted` → `uiStore.incrementPendingRequests()` + toast
  - **Payload:** `{ requestId, employeeName, requestType, targetDate }`
  - **Action:** Toast "New {requestType} request from {employeeName}". Increment `pendingRequests` KPI.

### Screen Components

- [x] `SummaryGrid` — 9 `GlassCard` tiles: Active Trips (blue), Delayed (red if > 0, green if 0), Open Incidents (red), Pending Requests (amber), Buses Available (green), Buses On Trip (blue), Buses Maintenance (grey), On-Time Rate (% with colour gradient), Avg Rating (star icon)
- [x] `AlertBanner` — horizontally scrollable alerts from `uiStore.alerts`, each dismissible (client-side only)
- [x] `ActiveTripsMap` — MapLibre map, one amber pulsing marker per active trip from `GET /tracking/live`, click marker → navigate to `/trips/:id`
- [x] `RecentIncidentsPanel` — last 5 unresolved incidents (from `GET /incidents?isResolved=false&pageSize=5`), link to `/incidents`

---

## Phase 3A — Network Management (`/stops`, `/routes`, `/buses`) ✅

**Permission:** `ManageRoutes` (stops + routes) · `ManageBuses` (buses)

### Stops (`/stops`)

#### API Calls

- [x] `GET /stops?search=&page=&pageSize=25` — paginated stop list
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `search?: string` (filter by stop name), `page: int`, `pageSize: int`
  - **Response 200:** `{ items: [{ stopId, stopName, latitude, longitude, geofenceRadius }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate `PagedTable`. Show stop name, coordinates (truncated to 4 decimals), geofence radius in metres.
  - **Side effects:** None

- [x] `GET /stops/{id}` — single stop detail
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ stopId, stopName, latitude, longitude, geofenceRadius }`
  - **Use:** Populate edit form.
  - **Errors:**
    - `404 NOT_FOUND` → "Stop not found"
  - **Side effects:** None

- [x] `POST /stops` — create a new bus stop
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ stopName: string ✱, latitude: decimal ✱, longitude: decimal ✱, geofenceRadius: int ✱ }`
  - **Field validation:** `latitude` -90 to 90, `longitude` -180 to 180, `geofenceRadius` 100–2000 metres
  - **Response 201:** `{ stopId, stopName, latitude, longitude, geofenceRadius }`
  - **Errors:**
    - `422 VALIDATION_ERROR` → field-level errors (e.g. "Geofence radius must be between 100 and 2000")
  - **Side effects:** Toast "Stop created" · Invalidate stops query · Close modal

- [x] `PUT /stops/{id}` — update a stop
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** same shape as `POST /stops`
  - **Response 200:** updated `StopDto`
  - **Errors:**
    - `404 NOT_FOUND` → "Stop not found"
    - `422 VALIDATION_ERROR` → field-level errors
  - **Side effects:** Toast "Stop updated" · Invalidate stops query · Close modal

- [x] `DELETE /stops/{id}` — soft-delete a stop
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Errors:**
    - `404 NOT_FOUND` → "Stop not found"
    - `409 CONFLICT` → "This stop is used by an active route and cannot be deleted" — show in the confirm dialog as an error
  - **Side effects:** Toast "Stop deleted" · Invalidate stops query · Close confirm dialog

#### Screen Components

- [x] `PagedTable` — columns: Name, Latitude, Longitude, Geofence Radius (m), Actions (Edit / Delete)
- [x] Search bar for stop name filtering
- [x] `StopFormModal` — create/edit form with map picker for coordinates. Click on map to set lat/lng. Geofence radius slider (100–2000 m) with circle preview on map.
- [x] `DeleteConfirmDialog` — "Delete stop {name}?" · 409 error shown inline
- [x] FAB: "+ Add Stop"

### Routes (`/routes`)

#### API Calls

- [x] `GET /routes?search=&direction=&isActive=&page=&pageSize=25` — paginated route list
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `search?: string`, `direction?: byte` (1 = inbound, 2 = outbound), `isActive?: bool`, `page: int`, `pageSize: int`
  - **Response 200:** `{ items: [{ routeId, routeName, direction, isActive }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate `PagedTable`. Show direction as "→ MCV" (inbound) or "MCV →" (outbound).
  - **Side effects:** None

- [x] `GET /routes/{id}` — route detail with ordered stops
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ routeId, routeName, direction, isActive, stops: [{ routeStopId, stopId, stopName, stopOrder, scheduledTime }] }`
  - **Use:** Show route detail page or populate edit form. Display stops as an ordered list with scheduled times.
  - **Errors:**
    - `404 NOT_FOUND` → "Route not found"
  - **Side effects:** None

- [x] `POST /routes` — create a new route with stops
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ routeName: string ✱, direction: byte ✱, isActive: bool ✱, stops: [{ stopId: int ✱, stopOrder: int ✱, scheduledTime: string ✱ ("HH:mm") }] ✱ }`
  - **Validation rules:**
    - Minimum 2 stops
    - `stopOrder` must be contiguous starting at 1
    - `scheduledTime` must increase with stop order (e.g. 07:00 → 07:15 → 07:45)
    - No duplicate `stopId` within one route
  - **Response 201:** full `RouteDetailDto`
  - **Errors:**
    - `422 VALIDATION_ERROR` → field-level errors (e.g. "Scheduled times must increase monotonically")
  - **Side effects:** Toast "Route created" · Invalidate routes query · Close modal

- [x] `PUT /routes/{id}` — update route and stop list
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** same shape as `POST /routes`
  - **Response 200:** updated `RouteDetailDto`
  - **Errors:**
    - `404 NOT_FOUND` → "Route not found"
    - `409 CONFLICT` → "This route has an active trip and cannot be modified right now"
    - `422 VALIDATION_ERROR` → field-level errors
  - **Side effects:** Toast "Route updated" · Invalidate routes query · Close modal

- [x] `DELETE /routes/{id}` — soft-delete a route
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Errors:**
    - `404 NOT_FOUND` → "Route not found"
    - `409 CONFLICT` → "This route has active or scheduled trips and cannot be deleted"
  - **Side effects:** Toast "Route deleted" · Invalidate routes query · Close confirm dialog

#### Screen Components

- [ ] `PagedTable` — columns: Name, Direction (inbound/outbound badge), Active (green/grey chip), Stop Count, Actions (View / Edit / Delete) — **built without Stop Count**: `GET /routes` doesn't return a stop count, so the column was omitted rather than faked
- [x] Filter bar: search, direction filter, active toggle
- [x] `RouteFormModal` — name, direction (radio: Inbound / Outbound), active toggle. Ordered stop list builder: add stops from `GET /stops` dropdown, drag to reorder, set `scheduledTime` per stop (time input). Map preview showing stop markers + polyline.
- [x] `RouteDetailDrawer` — right slide-over showing the ordered stop list with scheduled times on a map
- [x] `DeleteConfirmDialog` — 409 error shown inline
- [x] FAB: "+ Add Route"

### Buses (`/buses`)

#### API Calls

- [x] `GET /buses?status=&isBackup=&search=&page=&pageSize=25` — paginated bus list
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `status?: string` (`Available`, `OnTrip`, `Maintenance`, `OutOfService`), `isBackup?: bool`, `search?: string` (plate number), `page: int`, `pageSize: int`
  - **Response 200:** `{ items: [{ busId, plateNumber, capacity, isBackup, status, createdAt }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate `PagedTable`. Status chips: Available = green, OnTrip = blue, Maintenance = amber, OutOfService = grey.
  - **Side effects:** None

- [x] `GET /buses/{id}` — single bus detail
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ busId, plateNumber, capacity, isBackup, status, createdAt }`
  - **Use:** Populate edit form.
  - **Errors:**
    - `404 NOT_FOUND` → "Bus not found"
  - **Side effects:** None

- [x] `POST /buses` — register a new bus
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ plateNumber: string ✱, capacity: int ✱, isBackup: bool ✱, status: string ✱ }`
  - **Field details:** `status` should default to `"Available"` for new buses. `plateNumber` must be unique.
  - **Response 201:** `{ busId, plateNumber, capacity, isBackup, status, createdAt }`
  - **Errors:**
    - `409 CONFLICT` → "A bus with this plate number already exists" — show inline under plate number field
    - `422 VALIDATION_ERROR` → field-level errors
  - **Side effects:** Toast "Bus registered" · Invalidate buses query · Close modal

- [x] `PUT /buses/{id}` — update bus details
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** same shape as `POST /buses`
  - **Response 200:** updated `BusDto`
  - **Errors:**
    - `404 NOT_FOUND` → "Bus not found"
    - `409 CONFLICT` → "Plate number already in use by another bus"
  - **Side effects:** Toast "Bus updated" · Invalidate buses query · Close modal

- [x] `DELETE /buses/{id}` — soft-delete a bus
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Errors:**
    - `404 NOT_FOUND` → "Bus not found"
    - `409 CONFLICT` → "This bus is currently on an active trip and cannot be deleted"
  - **Side effects:** Toast "Bus removed from fleet" · Invalidate buses query · Close confirm dialog

- [x] `PATCH /buses/{id}/status` — change bus operational status
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ status: string ✱, note?: string }`
  - **Field details:** `status` is one of `"Available"`, `"OnTrip"`, `"Maintenance"`, `"OutOfService"`. `note` is an optional reason (e.g. "Scheduled service — engine oil change").
  - **Response 200:** updated `BusDto`
  - **Errors:**
    - `404 NOT_FOUND` → "Bus not found"
  - **Side effects:** Toast "Bus status updated to {status}" · Invalidate buses query

- [x] `GET /buses/available?at=&isBackup=` — available buses at a given time (used by trip scheduling) — client call implemented (`busesApi.available`); not yet wired to a picker UI, that lands with the Phase 4 trip scheduling modal
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `at: DateTimeOffset ✱` (URL-encoded), `isBackup?: bool`
  - **Response 200:** array of `BusDto`
  - **Use:** Populate bus picker dropdown in trip scheduling modals. Only shows buses with no conflicting trip at the specified time.
  - **Side effects:** None

#### Screen Components

- [x] `PagedTable` — columns: Plate Number, Capacity, Backup (yes/no badge), Status (colour chip), Created At, Actions (Edit / Status / Delete)
- [x] Filter bar: status dropdown, backup toggle, plate number search
- [x] `BusFormModal` — create/edit form: plate number, capacity (number input ≥ 1), backup toggle, status select
- [x] `StatusChangeModal` — quick status change: status dropdown + optional note field. Used for putting a bus into/out of maintenance.
- [x] `DeleteConfirmDialog` — 409 error shown inline
- [x] FAB: "+ Add Bus"

---

## Phase 4 — Trips List (`/trips`) ✅

**Permission:** `ViewLiveMap` or `ScheduleTrips`

### API Calls

- [x] `GET /trips?date=&from=&to=&routeId=&driverId=&busId=&status=&page=&pageSize=25` — paginated trip list — UI filter bar exposes single-date + route/driver/bus/status; `from`/`to` range params are wired in `tripsApi.list()`/`TripListQuery` but no range-picker UI in Phase 4's filter bar spec
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `date?: DateOnly` (single date), `from?: DateOnly` (range start), `to?: DateOnly` (range end), `routeId?: int`, `driverId?: int`, `busId?: int`, `status?: string` (`Scheduled`, `InProgress`, `Completed`, `Cancelled`, `Stale`), `page: int`, `pageSize: int`
  - **Response 200:** `{ items: [{ tripId, routeId, routeName, busId, busPlate, driverId, driverName, tripDate, scheduledStart, actualStart, actualEnd, status }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate `PagedTable`. Status chips: Scheduled = grey, InProgress = blue + pulse, Completed = green, Cancelled = red, Stale = amber + pulse.
  - **Side effects:** None

- [x] `GET /trips/stale` — stale trips panel
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** array of `TripSummaryDto`
  - **Use:** Populate the collapsible `StaleTripsPanel`. Each row shows route, driver, last signal time.
  - **Side effects:** None

- [x] `GET /routes` — route filter dropdown
  - *(see Phase 3A for full details)*
  - **Use:** Populate route filter dropdown. Cache locally.

- [x] `GET /users?role=Driver&isActive=true` — driver filter dropdown
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Use:** Populate driver filter dropdown in trip list and scheduling forms.

- [x] `POST /trips` — schedule new trip
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ routeId: int ✱, busId: int ✱, driverId: int ✱, tripDate: DateOnly ✱, scheduledStart: DateTimeOffset ✱ }`
  - **Response 201:** full `TripDetailDto` with `tripId`, `status: "Scheduled"`, `rowVersion`
  - **Errors:**
    - `409 RESOURCE_DOUBLE_BOOKED` → "Bus ABC-1234 is already assigned to Trip #102 at this time" or "Driver Mohamed is already assigned…". Show inline in modal identifying which resource conflicts.
    - `422 VALIDATION_ERROR` → field-level errors (e.g. "Driver must have the Driver role", "Scheduled start cannot be in the past")
  - **Side effects:** Toast "Trip scheduled" · Invalidate trips query · Close modal

- [x] `POST /trips/bulk` — bulk schedule recurring trips
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ routeId: int ✱, busId: int ✱, driverId: int ✱, startDate: DateOnly ✱, endDate: DateOnly ✱, daysOfWeek: int[] ✱, departureTime: string ✱ ("HH:mm"), skipDates?: DateOnly[] }`
  - **Field details:** `daysOfWeek` uses 0 = Sunday, 1 = Monday, …, 6 = Saturday. `skipDates` are specific dates to exclude (e.g. holidays).
  - **Response 201:** `{ created: int, skipped: [{ date, reason }] }`
  - **Use:** Show summary: "Created {created} trips. {skipped.length} dates skipped." Show skipped dates with reasons in a collapsible list.
  - **Errors:**
    - `409` → scheduling conflicts. Show per-date skip reasons.
    - `422` → validation errors
  - **Side effects:** Toast "Bulk schedule created: {created} trips" · Invalidate trips query · Close modal

- [x] `PUT /trips/{id}` — edit a scheduled trip — note: the 409 concurrency-conflict diff (`lastModifiedBy`/`lastModifiedAt`/`fields[]`/`currentRowVersion`) comes back as top-level properties on the error body, not nested under a `conflict` key as this doc's wording implies; verified live and fixed in `ApiError`
  - **Headers:** `Authorization: Bearer <accessToken>`, `If-Match: "<rowVersion>"` ✱
  - **Request:** `{ routeId: int ✱, busId: int ✱, driverId: int ✱, tripDate: DateOnly ✱, scheduledStart: DateTimeOffset ✱ }`
  - **Response 200:** updated `TripDetailDto` with new `rowVersion`
  - **Use:** Update `useRowVersion` cache with the new `rowVersion`.
  - **Errors:**
    - `400 IF_MATCH_REQUIRED` → "`If-Match` header is missing" (bug in frontend — should never happen)
    - `400 INVALID_IF_MATCH` → "`If-Match` value is not valid" (bug in frontend)
    - `404 NOT_FOUND` → "Trip not found"
    - `409 CONFLICT` → Either row version mismatch (concurrent edit) or scheduling conflict. If row version mismatch: show field-level diff dialog with `lastModifiedBy`, `lastModifiedAt`, `fields[]`, `currentRowVersion`. User can review and re-submit with the new `rowVersion`.
  - **Side effects:** Toast "Trip updated" · Invalidate trips query · Close modal · Update `useRowVersion` cache

- [x] `DELETE /trips/{id}` — cancel a scheduled trip
  - **Headers:** `Authorization: Bearer <accessToken>`, `If-Match: "<rowVersion>"` ✱
  - **Response:** `204 No Content`
  - **Errors:**
    - `400 IF_MATCH_REQUIRED` → missing header (frontend bug)
    - `404 NOT_FOUND` → "Trip not found"
    - `409 CONFLICT` → "This trip has already started or been completed and cannot be cancelled"
  - **Side effects:** Toast "Trip cancelled" · Invalidate trips query · Close confirm dialog

- [x] `POST /trips/{id}/force-end` — force-end a stale trip
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ reason: string ✱, actualEnd: DateTimeOffset ✱ }`
  - **Response 200:** updated `TripDetailDto` with `status: "Completed"`
  - **Errors:**
    - `404 NOT_FOUND` → "Trip not found"
    - `409 CONFLICT` → "Trip is not in InProgress or Stale status"
  - **Side effects:** Toast "Trip force-ended" · Invalidate trips + stale queries · Close modal · Decrement `activeTrips` in `uiStore`

### SignalR Events

- [x] `TripStarted` → update row status chip to InProgress — via broad `['trips']` query invalidation + refetch, not an in-place local mutation (same pattern as the rest of the app)
- [x] `TripEnded` → update row status chip to Completed — same invalidation pattern
- [x] `TripStale` → amber indicator on row + add to stale panel — `SignalRProvider`'s handler only invalidated `['trips','live']`, missing `['trips']`/`['trips','stale']`; fixed
- [x] `TripAutoClosed` → update row to Completed

### Screen Components

- [x] `PagedTable` with columns: Date, Route, Driver, Bus, Scheduled Start, Status, Actions (Edit / Cancel / Force-End)
- [x] Filter bar: date picker, route dropdown, driver dropdown, bus dropdown, status pills
- [x] `TripScheduleModal` — route / bus / driver / date / time pickers. Bus picker uses `GET /buses/available?at=...` filtered to selected time. Driver picker uses `GET /users?role=Driver&isActive=true`. 409 conflict shown inline identifying the conflicting resource.
- [x] `BulkScheduleModal` — date range pickers + days of week checkboxes (Mon–Sun) + skip dates date picker. Show per-date skip reasons in result summary.
- [x] `ForceEndModal` — reason text area (required) + actual end datetime picker
- [x] `StaleTripsPanel` — collapsible panel above the table, `LivePulseRing` amber on each row, "Force End" action per row
- [x] `EditTripModal` — same fields as schedule modal. On 409 concurrency conflict: show field-level diff (`EditConflictDialog`) with old vs. current values, `lastModifiedBy`, `lastModifiedAt`. User can "Use current values and retry" or "Cancel".
- [x] FAB: "+ Schedule Trip" — top-right header button (same convention as Stops/Routes/Buses FABs from Phase 3A), not a literal floating corner button

---

## Phase 5 — Trip Detail (`/trips/:id`) ✅

**Permission:** `ViewLiveMap`

### API Calls

- [x] `GET /trips/{id}` — header info — populates `TripHeaderCard`; rowVersion is threaded via the full `trip` object into `EditTripModal`/`ForceEndModal` (same pattern as Phase 4) rather than the separate `useRowVersion` cache, since neither modal needs a second source of truth for it

- [ ] `GET /trips/{id}/arrivals` — stop timeline *(⚠ backend Phase 7 — not yet available)* — confirmed: no `/arrivals` route exists on `TripsController`. `StopTimeline` renders an honest "coming soon" placeholder instead of calling an endpoint that would just 404.

- [ ] `GET /trips/{id}/eta?stopId=` — ETA for a stop *(⚠ backend Phase 7 — not yet available)* — confirmed: no `/eta` route exists either. Also note for whenever this ships: the live `EtaUpdated` SignalR payload has no `source` field despite this doc's response shape listing one (see `ITrackingHubContext.cs`) — the REST response may differ too.

- [x] `GET /trips/{id}/locations?simplify=true` — GPS trail polyline

- [x] `GET /trips/{id}/location/latest` — client call implemented (`tripsApi.getLatestLocation`); not yet wired to a reconnect handler (`onreconnected` in `SignalRProvider` doesn't call it per-trip). Also: live response is `204 No Content` with an empty body when no location exists, not `200` + `null` as documented here.

- [x] `GET /trips/{id}/attendance` — attendance table — **found and fixed a live bug**: this endpoint hand-rolls its own permission check (`_currentUser.Permissions.Contains(...)`) instead of using `[RequirePermission]`, so it never got the SuperAdmin bypass and 403'd our SuperAdmin test account. `StartTrip`/`EndTrip` had the identical bug (same file, same pattern) — fixed all four in `TripsController.cs`.

- [x] `PUT /trips/{id}/attendance` — admin edit attendance

- [x] `GET /trips/{id}/ratings` — ratings panel — the distribution bar chart is computed client-side from the fetched `comments[]` (bucketed by star rating); `TripRatingsDto` itself has no server-side distribution field, only the separate driver rating-summary endpoint (Phase 8) does

- [x] `PUT /trips/{id}` — edit scheduled trip — reuses Phase 4's `EditTripModal` as-is

- [x] `POST /trips/{id}/force-end` — force-end stale/in-progress trip — reuses Phase 4's `ForceEndModal` as-is

- [x] `POST /trips/{id}/replace` — dispatch backup bus

- [x] `POST /trips/{id}/end` — admin-initiated end — client call implemented (`tripsApi.endTrip`) but no dedicated UI trigger, matching this phase's own Screen Components list (no "End Trip" button/modal is called for — it needs lat/lng, which doesn't fit a desktop admin action naturally). Also: the live backend doesn't actually read/enforce the documented `Idempotency-Key` header; sent anyway per the established client convention.

### SignalR Events (subscribe on mount, unsubscribe on unmount)

- [x] `SubscribeToTrip(tripId)` on mount
- [x] `UnsubscribeFromTrip(tripId)` on unmount
- [x] `LocationUpdated` → update map marker position (direct state, no fetch)
  - **Payload:** `{ tripId, latitude, longitude, speed, heading, recordedAt }` — verified against `LocationUpdatedPayload` in `ITrackingHubContext.cs`, matches
- [x] `StopArrived` → invalidate arrivals query → green checkmark on timeline — handler registered and invalidates `['trips', id, 'arrivals']`, but nothing subscribes to that query key yet (see `StopTimeline` note above); wired ahead of the backend so Phase 7 only needs to add the query
- [x] `EtaUpdated` → `setQueryData` for instant update — same as above; invalidates rather than `setQueryData` since there's no query yet to patch
- [x] `TripEnded` → show completion banner
  - **Payload:** `{ tripId, actualEnd }` — backend also sends `totalDelayMinutes`, unused here
- [x] `TripReplaced` → show replacement banner with link to new trip
- [x] `TripStale` → show amber stale warning banner
  - **Payload:** `{ tripId, lastSeenAt }` — backend also sends `routeName`/`silentMinutes`, unused here

### Screen Components

- [x] `TripMap` — animated marker with `LivePulseRing`, GPS trail polyline, stop markers with geofence circles (radius from route stops)
- [ ] `StopTimeline` — placeholder only ("coming soon" card) — see the `GET /trips/{id}/arrivals` note above; the real stepper needs Phase 7's backend
- [x] `TripHeaderCard` — driver, bus plate, route, status chip (large), delay badge (±N min)
- [x] `AttendanceTable` — employee name + attendance status chip. Editable if user has `ScheduleTrips` permission → inline status dropdown per row + "Save" button → `PUT /trips/{id}/attendance`
- [x] `RatingsPanel` — avg trip + driver rating (stars), distribution bar chart, scrollable comments
- [x] `ForceEndModal` — reused from Phase 4 as-is
- [x] `ReplaceBusModal` — bus picker from `GET /buses/available?at=now`, driver picker from `GET /users?role=Driver&isActive=true`, reason text, `incidentId` select from `GET /incidents?isResolved=false` (plain `<select>`, not a search-as-you-type autocomplete — no combobox primitive in the UI kit yet)
- [x] `EditTripModal` — reused from Phase 4 as-is; concurrency conflict field-level diff already handled there

---

## Phase 6 — Requests Queue (`/requests`) ✅

**Permission:** `ApproveRequests`

### API Calls

- [x] `GET /requests?status=Pending&requestType=&routeId=&date=&search=&page=&pageSize=25` — admin request queue — **fixed two live backend bugs**: (1) `RequestDto` genuinely had no `userId`/`employeeName` fields at all — `MapDto` never referenced `r.User` and it was never `.Include()`'d, so the admin queue couldn't identify who submitted anything; added both. (2) same pagination bug as Phase 3A's Stops/Routes/Buses — `GetAdminQueueAsync` computed `Skip`/`Take` internally but returned a bare `IReadOnlyList<RequestDto>`, never the `{items, totalCount, ...}` envelope; now returns `PagedResult<RequestDto>`. `routeId`/`search` are wired in the API layer but have no dedicated filter UI — this phase's own Screen Components list only calls for type tabs, not a route dropdown or search box.

- [x] `GET /requests/pending-count` — badge count — also fixed: the sidebar badge was previously *only* ever incremented by the `RequestSubmitted` SignalR event and started at 0 every session regardless of actual pending count. `RequestsPage` now fetches this on load and syncs `uiStore.pendingRequestsCount` for real.

- [x] `POST /requests/{id}/approve` — approve a pending request — minor live quirk noted, not fixed (doesn't affect any UI here): the immediate response's `reviewedByName` is `null` right after approving even though `reviewedBy` is set correctly — the entity's `Reviewer` nav property isn't refreshed after the in-memory FK change, so it only resolves on the next full fetch.

- [x] `POST /requests/{id}/reject` — reject a pending request

- [x] `POST /requests/bulk-review` — batch approve/reject — verified live with a mix of valid and invalid IDs; confirmed real `207` on partial failure (not just documented behavior)

### SignalR Events

- [x] `RequestSubmitted` → invalidate queries + toast + increment badge — already wired globally in `SignalRProvider` from an earlier phase; unchanged here

### Screen Components

- [x] `PagedTable` — columns: Employee Name, Type (badge), Target Date, Status (chip), Submitted At, Actions (Review)
- [x] Filter tabs: All | Route Change | Absence | Late Arrival | Stop Change
- [x] `ReviewModal` — shows full request detail (type-specific fields, with route/stop names resolved from the Routes/Stops lists rather than bare IDs), approve/reject radio, note field (required for reject, optional for approve). Uses the request row's own `rowVersion` for `If-Match`. 409 "already reviewed" shown inline.
- [x] `BulkReviewBar` — appears when checkboxes are selected: "Approve N" / "Reject N" buttons with shared note field (required to reject, optional to approve — matches the backend's actual per-decision validation). 207 response shows per-item result in a summary list.
- [x] Empty state: green ✓ "No pending requests"

---

## Phase 7 — Incidents (`/incidents`) ✅

**Permission:** `HandleIncidents`

### API Calls

- [x] `GET /incidents?isResolved=false&severity=&from=&to=&routeId=&page=&pageSize=25` — incident list — **fixed two live backend bugs**: (1) same pagination bug as every other list endpoint through Phase 6 — `GetIncidentsAsync` computed `Skip`/`Take` but returned a bare list, never `PagedResult`; fixed. (2) `IncidentSummaryDto` had no `routeId`/`routeName` at all — the doc's own PagedTable needs a Route column and this DTO simply couldn't supply it; added both fields + the missing `Trip`→`Route` `.Include()`.

- [x] `GET /incidents/{id}` — detail in drawer

- [x] `POST /incidents/{id}/resolve` — mark resolved — the live response is actually `IncidentSummaryDto` (no `busPlate`), not `IncidentDetailDto` as documented — `incidentsApi.resolve()` typed and returns it correctly now instead of discarding the body. Also: an empty/short resolution note returns `400`, not the documented `422` — harmless in practice since the client-side zod schema already blocks submission below 10 characters, but the exact status code differs from the doc.

- [x] `POST /trips/{id}/replace` — dispatch backup bus (also in Phase 5) — reused Phase 5's `ReplaceBusModal` component as-is via its `presetIncidentId` prop, built for exactly this call site

### SignalR Events

- [x] `IncidentReported` → prepend to list + toast with severity colour + audio alert if severity ≥ 3 — **fixed a real payload mismatch**: the live payload (`ITrackingHubContext.cs`) is `{ incidentId, tripId, type, severity, latitude, longitude }` — no `routeName`, no `description`, and the type field is literally named `type` not `incidentType`. The frontend interface previously assumed the documented (wrong) shape, so `payload.routeName`/`payload.description` were always `undefined`. Rewrote the handler to use only real fields, added a severity-coloured `sonner` toast (error/warning/default by tier) and a Web-Audio-generated beep for severity ≥ 3 (no audio asset needed), and wired `incrementOpenIncidents()` which nothing did before.

### Screen Components

- [x] `PagedTable` — columns: Time, Route, Trip (link), Type (badge), Severity (colour chip), Status (Open/Resolved), Actions (View / Resolve)
- [x] `SeverityFilter` — pill buttons: All | Low | Medium | High | Critical — note: `GET /incidents` takes one `severity` value, not a set, so the "Critical" pill filters to severity 4 specifically; severity 5 (same "Critical" label, darker shade) is still visible under "All"
- [x] `IsResolvedToggle` — "Open only" (default) / "Show all"
- [x] Unresolved Critical/High rows → pulsing red left border — added an optional `getRowClassName` prop to the shared `PagedTable` for this (backward compatible, no other caller affected)
- [x] `IncidentDetailDrawer` — right slide-over: map with pin at incident location, incident description, trip + route + driver info, resolution form (if unresolved — links to `ResolveModal` rather than duplicating the form inline), "Dispatch Backup Bus" CTA button (opens `ReplaceBusModal`)
- [x] `ResolveModal` — resolution notes text area (required, min length). 409 already-resolved shown inline.
- [x] `ReplaceBusModal` — reused from Phase 5 unchanged

Also fixed while here, not scoped to Incidents specifically: `StatusChip`'s severity colour/label scheme only had 3 buckets with a generic "Severity N" label — rewritten to the 5-tier Low/Medium/High/Critical/Critical scheme this phase (and Phase 8's reports) actually need. `IncidentType` fixed to a string union (8 for 8 enums checked now share the wire-format bug). Added the missing `HandleIncidents` router guard on `/incidents` — like `/requests` before this phase, it had none.

---

## Phase 8 — Reports (`/reports`) ✅

**Permission:** `ViewReports`

> **Backend gap fixed this phase:** none of the report endpoints accepted `from`/`to`
> at all before this phase — `ReportsController` only bound `format`, and
> `ReportService`/`AttendanceReportQuery` had no date params anywhere. Added
> `DateOnly? from, DateOnly? to` end-to-end (interface → service → controller) for
> Punctuality, Driver, Route, Incidents, and `From`/`To` on `AttendanceReportQuery`,
> since the doc's required `DateRangePicker` would otherwise have been decorative.
> Verified live with curl — `TripPunctuality` is backed by SQL view
> `vw_TripPunctuality`, which has a `TripDate` column, so filtering was feasible.
>
> Punctuality legitimately returns `{"totalTrips":0,...}` regardless of date
> range in the current test DB — the view only includes trips that have actually
> started, and every seeded trip is still `Scheduled`/`Cancelled`. Confirmed via
> `/reports/incidents` returning real data on the same request. Not a bug.

### API Calls

- [x] `GET /reports/punctuality?from=&to=` — Punctuality tab
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`, `format?: string` (`json` default, `csv` for export)
  - **Response 200:** `{ totalTrips, onTimeTrips, onTimeRate (0–1), averageDelayMinutes, byRoute: [{ routeId, routeName, onTimeRate, avgDelayMinutes }] }` — matches `PunctualityReportDto` exactly
  - **Use:** Show `onTimeRate` as percentage in a `GlassCard`. Render `byRoute` as a Recharts `BarChart` with on-time rate per route. Click a bar → drill into `GET /reports/routes/{id}`.
  - **Side effects:** None

- [x] `GET /reports/routes/{id}?from=&to=` — per-route drill down
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`, `format?: string`
  - **Response 200:** `{ routeId, routeName, totalTrips, onTimeRate, byStop: [{ stopId, stopName, avgDelayMinutes }] }` — `byStop` is **permanently `[]`** right now (`RouteService` comment: "Per-stop delay requires TripStopArrivals (Phase 7) — stubbed until then"). UI shows an honest "No per-stop delay data yet" message instead of a fake empty chart.
  - **Use:** Show per-stop delay breakdown as a horizontal bar chart. Identify problematic stops.
  - **Side effects:** None

- [x] `GET /reports/drivers/{id}?from=&to=` — per-driver drill down
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`, `format?: string`
  - **Response 200:** `{ driverId, driverName, totalTrips, onTimeRate, averageDelayMinutes, incidentCount, averageRating }`
  - **Use:** Show driver performance card with all metrics.
  - **Errors:**
    - `404 NOT_FOUND` → "Driver not found"
  - **Side effects:** None

- [x] `GET /drivers/{id}/rating-summary?from=&to=` — driver rating distribution
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`
  - **Response 200:** `{ averageDriverRating, totalRatings, distribution: { "1": int, "2": int, "3": int, "4": int, "5": int } }`
  - **Use:** Show star distribution bar chart in driver detail view. Average rating as large number with star icon.
  - **Side effects:** None
  - **Note:** the old `DRIVER_RATINGS` frontend constant pointed at a nonexistent `/drivers/{id}/ratings` route; renamed to `DRIVER_RATING_SUMMARY` pointing at the real path (confirmed unused elsewhere before renaming).

- [x] `GET /reports/attendance?routeId=&groupBy=day&from=&to=` — Attendance tab
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `routeId?: int`, `groupBy?: string` (`day` default, `route`), `from?: DateOnly`, `to?: DateOnly`, `format?: string`
  - **Response 200:** `{ totalRecords, presentCount, absentCount, notifiedAbsenceCount, attendanceRate (0–1), groups: [{ groupKey, present, absent, notifiedAbsence }] }`
  - **Use:** Render `groups` as a Recharts `LineChart` (grouped by day) or `BarChart` (grouped by route). Show `attendanceRate` as percentage KPI card.
  - **Side effects:** None

- [x] `GET /reports/incidents?from=&to=` — Incidents tab
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`, `format?: string`
  - **Response 200:** `{ totalIncidents, openIncidents, meanTimeToResolutionMinutes, byType: [{ type, count }], bySeverity: [{ severity, count }] }`
  - **Use:** Render `byType` as a `PieChart`, `bySeverity` as a `BarChart`. Show `meanTimeToResolutionMinutes` as a stat card.
  - **Side effects:** None

- [ ] `GET /eta/segments` — Segments tab *(⚠ still not available — no `/eta/segments` route exists anywhere in the backend, confirmed by search across all controllers. Shown as an honest placeholder card, not implemented.)*
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** learned travel times table by segment + hour slot
  - **Use:** Display as a data table with from-stop, to-stop, day-of-week, hour, average minutes, P85 minutes, sample count.
  - **Side effects:** None

- [x] CSV Export — append `?format=csv` to any report endpoint
  - **Implementation:** Fetch with Axios (to include auth header), receive as Blob, create a temporary URL, trigger download. Do NOT use `<a href>` — the auth header would be missing.
  - **Side effects:** File download triggered in browser

### Screen Components

- [x] Tab bar: Punctuality | Attendance | Incidents | Segments
- [x] `DateRangePicker` — shared, synced to URL params (`from`, `to`) via a `useDateRange` hook (extracted to its own file per React_Standards.md to avoid a fast-refresh lint warning from co-exporting a hook and a component)
- [x] `ExportButton` — constructs CSV URL, fetches with Axios (`responseType: 'blob'`), triggers Blob download
- [x] **Punctuality tab:** on-time rate `GlassCard`, Recharts `BarChart` by route, clickable → route detail
- [x] **Attendance tab:** Recharts `LineChart` grouped by day/week, route filter dropdown
- [x] **Incidents tab:** `PieChart` by type, `BarChart` by severity, mean-time-to-resolution stat card
- [ ] **Segments tab:** learned travel times table by segment + hour slot — shows "No segment data yet" placeholder since the endpoint doesn't exist
- [x] Driver lookup — search by name/number → `GET /reports/drivers/{id}` → rating distribution (`GET /drivers/{id}/rating-summary`) + punctuality

---

## Phase 9 — Users Management (`/users`) ✅

**Permission:** `ManageUsers` (SuperAdmin has all permissions implicitly)

> **Real gating is finer-grained than the doc implies.** `GET /permissions` and
> `GET /users/{id}/permissions` require **`ManagePermissions`**, not `ManageUsers`
> (verified against `PermissionsController.cs`) — a `ManageUsers`-only admin will
> 403. `PUT /users/{id}/permissions` requires the **`SuperAdmin` role specifically**
> (`[Authorize(Policy = "Role:SuperAdmin")]`), stricter still. And the backend
> refuses to assign permissions to anyone but an **Admin-role** user — `PUT
> /users/{id}/permissions` on an Employee/Driver/SuperAdmin returns `422
> VALIDATION_FAILED` ("Permissions can only be assigned to users with the Admin
> role"), confirmed live via curl. The "Permissions" action button is hidden
> unless both `can(ManagePermissions)` and `row.role === 'Admin'` hold.

### API Calls

- [x] `GET /users?role=&search=&isActive=&page=&pageSize=25` — user list
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `search?: string` (name or employee number), `role?: string` (`Employee`, `Driver`, `Admin`, `SuperAdmin`), `isActive?: bool`, `page: int`, `pageSize: int`
  - **Response 200:** `{ items: [{ userId, employeeNumber, fullName, phoneNumber, role, isActive, lastLoginAt }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate `PagedTable`. Role badges: SuperAdmin = purple, Admin = blue, Driver = amber, Employee = grey.
  - **Side effects:** None

- [x] `GET /users/{id}` — user detail
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ userId, employeeNumber, fullName, phoneNumber, role, permissions[], defaultStopId, canSelectOwnRoute, isActive, lastLoginAt, createdAt, rowVersion }`
  - **Use:** Populate edit form. Cache `rowVersion` via `useRowVersion`.
  - **Errors:**
    - `403 FORBIDDEN` → "Accessing another user without ManageUsers permission"
    - `404 NOT_FOUND` → "User not found"
  - **Side effects:** Cache `rowVersion`

- [x] `POST /users` — create a new user
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ employeeNumber: string ✱, fullName: string ✱, phoneNumber?: string, roleName: string ✱, defaultStopId?: int, canSelectOwnRoute: bool ✱, initialPassword: string ✱ }`
  - **Field details:**
    - `roleName` — `"Employee"`, `"Driver"`, `"Admin"`, or `"SuperAdmin"`. Only SuperAdmin can create SuperAdmin accounts; hide the option for Admin users.
    - `phoneNumber` — optional, E.164 format recommended
    - `defaultStopId` — only relevant for Employee role; autocomplete from stops list
    - `initialPassword` — temporary password; user must change on first login
  - **Response 201:** full `UserDetailDto` with `userId`, `createdAt`, `rowVersion`
  - **Errors:**
    - `403 FORBIDDEN` → "Only SuperAdmin can create SuperAdmin accounts"
    - `409 CONFLICT` → "An employee with this number already exists" — show inline under employee number field (verified live)
    - `422 VALIDATION_ERROR` → field-level errors
  - **Side effects:** Toast "User created" · Invalidate users query · Close modal

- [x] `PUT /users/{id}` — edit user
  - **Headers:** `Authorization: Bearer <accessToken>`, `If-Match: "<rowVersion>"` ✱
  - **Request:** `{ fullName: string ✱, phoneNumber?: string, roleName: string ✱, defaultStopId?: int, canSelectOwnRoute: bool ✱, isActive: bool ✱ }`
  - **Response 200:** updated `UserDetailDto` with new `rowVersion`
  - **Use:** also how a user is deactivated/reactivated — toggle `isActive` and submit. There is no separate deactivate/reactivate endpoint (the frontend previously had dead `USER_DEACTIVATE`/`USER_REACTIVATE` constants pointing nowhere; removed).
  - **Errors:**
    - `400 IF_MATCH_REQUIRED` → missing `If-Match` header (frontend bug)
    - `403 FORBIDDEN` → "Only SuperAdmin can promote to SuperAdmin role"
    - `409 CONFLICT` → row version mismatch (concurrent edit). Show conflict dialog.
    - `422 VALIDATION_ERROR` → field-level errors
  - **Side effects:** Toast "User updated" · Invalidate users query · Close modal · Update `useRowVersion` cache

- [x] `DELETE /users/{id}` — soft delete
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Errors:**
    - `404 NOT_FOUND` → "User not found"
    - `409 CONFLICT` → "Cannot delete: user has active trips or other dependencies" — show in confirm dialog as error
  - **Side effects:** Toast "User removed" · Invalidate users query · Close confirm dialog

- [x] `GET /permissions` — permission catalogue for checkbox grid
  - **Headers:** `Authorization: Bearer <accessToken>` — requires `ManagePermissions`, not `ManageUsers` (see phase note above)
  - **Response 200:** `[{ permissionId, permissionKey, description }]`
  - **Use:** Render as checkbox grid in `PermissionsModal`. 11 permissions total (verified count live).
  - **Side effects:** Cache locally (1 hour)

- [x] `GET /users/{id}/permissions` — current permissions for an admin user
  - **Headers:** `Authorization: Bearer <accessToken>` — requires `ManagePermissions`
  - **Response 200:** a **bare `string[]`** of permission keys — *not* `{ userId, permissionKeys: string[] }` as documented. Verified live (`PermissionService.GetUserPermissionsAsync` is typed `Task<IReadOnlyList<string>>`) and fixed the frontend `UserPermissions` type to `type UserPermissions = string[]`.
  - **Use:** Pre-check boxes in the permissions modal.
  - **Side effects:** None

- [x] `PUT /users/{id}/permissions` — replace permission set (SuperAdmin role only)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ permissionKeys: string[] ✱ }` — array of permission keys to assign (replaces all existing)
  - **Response 200:** a bare `string[]` of the new permission keys (same shape correction as the GET above)
  - **Errors:**
    - `400 BAD_REQUEST` → "Unknown permission key" — one of the keys doesn't exist
    - `404 NOT_FOUND` → "User not found"
    - `422 VALIDATION_FAILED` → "Permissions can only be assigned to users with the Admin role" — undocumented, found live; see phase note above
  - **Side effects:** Toast "Permissions updated" · Close modal

- [x] `GET /users/{id}/routes` — routes assigned to a user
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** **`[{ routeId, stopId, assignedByAdmin, createdAt }]`** — not `[{ routeId, routeName, direction }]` as documented. Verified against `UserRouteAssignmentDto`; no `routeName`/`direction` comes back, so the UI resolves the route name from the already-fetched routes list (same pattern as Phase 6's `RequestDetail`).
  - **Use:** Pre-populate route assignment modal.
  - **Side effects:** None

- [x] `PUT /users/{id}/routes` — replace route assignments
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** **`{ assignments: [{ routeId: int, stopId: int }] } ✱`** — not `{ routeIds: int[] }` as documented. Verified against `RouteAssignmentItem`/`UpdateUserRoutesRequest.cs`: each assignment needs a pickup stop, not just a route ID. Live-tested via curl.
  - **Response 200:** updated route list (same corrected shape as the GET above)
  - **Errors:**
    - `404 NOT_FOUND` → "User or route not found"
  - **Side effects:** Toast "Routes updated" · Close modal

- [x] `GET /routes` + `GET /stops` — for route/stop assignment pickers
  - *(see Phase 3A for full details)*

### Screen Components

- [x] `PagedTable` — columns: Employee No., Name, Role (badge), Active (green/grey), Last Login, Actions (Edit / Permissions / Routes / Delete)
- [x] Role filter tabs: All | Admin | Driver | Employee
- [x] `UserFormModal` — create/edit; role selector hides SuperAdmin for non-SA users; E.164 phone validation; `defaultStopId` autocomplete from `GET /stops`; 409 duplicate employee number shown inline
- [x] `PermissionsModal` — checkbox grid (from `GET /permissions`); confirm dialog warns "This changes what the admin can do" and notes the 5-minute JWT lifetime delay; note "SuperAdmin always has all permissions" shown for SuperAdmin users; save button only rendered for SuperAdmin role, trigger only shown for Admin-role target users (see phase note)
- [x] `RouteAssignmentModal` — select from `GET /routes`, add/remove routes with a per-route pickup-stop selector sourced from that route's real stop list (`GET /routes/{id}`), so an invalid stop can't be picked
- [x] `DeleteConfirmDialog` — 409 "user has active dependencies" shown as error inside dialog

---

## Phase 10 — Settings (`/settings`) ✅

**Permission:** SuperAdmin only — confirmed: both `GET` and `PUT /settings` carry `[Authorize(Policy = "Role:SuperAdmin")]` in `SettingsController.cs`.

> **Validation is looser than the doc's table.** `UpdateSettingsRequestValidator`
> (FluentValidation) only enforces `> 0` on every field — there is no 100–2000
> range check on `defaultGeofenceRadius` and no `≥ 5` floor on
> `locationIntervalSeconds`/`etaCacheSeconds` server-side. A validation failure
> comes back as `422 VALIDATION_FAILED` (this codebase's standard shape), not
> `400 BAD_REQUEST` as documented. The frontend enforces the doc's stricter
> per-field ranges client-side (disabling Save when out of range) since the
> backend won't catch them.

### API Calls

- [x] `GET /settings` — load current system settings
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ delayAlertThresholdMinutes, defaultGeofenceRadius, locationIntervalSeconds, ratingWindowHours, etaCacheSeconds }` — matches `SettingsDto` exactly
  - **Use:** Populate form fields with current values.
  - **Side effects:** None

- [x] `PUT /settings` — save settings (all fields optional — omit to keep current value)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ delayAlertThresholdMinutes?: int, defaultGeofenceRadius?: int, locationIntervalSeconds?: int, ratingWindowHours?: int, etaCacheSeconds?: int }`
  - **Response 200:** updated `SettingsDto` (the controller re-fetches after applying the partial update)
  - **Errors:**
    - `422 VALIDATION_FAILED` → "must be greater than 0" — not `400 BAD_REQUEST` as documented (see phase note)
  - **Side effects:** Toast "Settings saved" · Optimistic update → rollback on error

### Screen Components

- [x] `SettingsForm` — number inputs with validation per setting; plain controlled inputs rather than React Hook Form + Zod, since each field saves independently as its own mutation rather than one form submit
- [x] Save per section (not global save) — one Save button per `GlassCard`, only enabled when that field is dirty and within range
- [x] Optimistic update → rollback on error via `queryClient.setQueryData(['settings'], ...)`
- [x] `accessTokenMinutes` shown as read-only info (changing requires redeploy)

| Setting | Input Type | Validation |
|---|---|---|
| `delayAlertThresholdMinutes` | Number | ≥ 1 |
| `defaultGeofenceRadius` | Number | 100–2000 |
| `locationIntervalSeconds` | Number | ≥ 5 |
| `ratingWindowHours` | Number | ≥ 1 |
| `etaCacheSeconds` | Number | ≥ 5 |

---

## Phase 11 — Audit Logs (`/audit-logs`) ✅

**Permission:** `ViewAuditLogs` — confirmed against `[RequirePermission(PermissionKeys.ViewAuditLogs)]` on `AuditLogsController.cs`. The router guard and sidebar nav item previously required the **SuperAdmin role**, which is stricter than the backend actually enforces; both fixed to gate on the `ViewAuditLogs` permission instead so an Admin granted just that permission can get in.

> **Backend gap fixed this phase:** `GetAuditLogsAsync` computed `Skip`/`Take`
> internally (and `AuditLogQuery` already carried `Page`/`PageSize`) but
> returned a bare `IReadOnlyList<AuditLogDto>` instead of a `PagedResult<T>` —
> the same pagination-envelope bug found in Stops/Routes/Buses/Requests/
> Incidents in earlier phases. Fixed end-to-end (interface → service) to wrap
> in `PagedResult<AuditLogDto>` with a real `TotalCount` from `CountAsync`.
>
> **Entity values differ from the doc.** The real values written by
> `AuditSaveChangesInterceptor` are the EF Core CLR type names: `User`,
> `Permission`, `Route`, `Stop`, `Bus`, `Trip`, `SystemSettings` — not the
> doc's `Settings` (the actual value is `SystemSettings`), and the doc omits
> `Permission` entirely. The entity filter dropdown uses the real 7 values.

### API Calls

- [x] `GET /audit-logs?userId=&entity=&entityId=&action=&from=&to=&page=&pageSize=50` — audit trail
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `userId?: int` (filter by acting user), `entity?: string` (`User`, `Permission`, `Route`, `Stop`, `Bus`, `Trip`, `SystemSettings`), `entityId?: string`, `action?: string` (`Create`, `Update`, `Delete`), `from?: DateTime`, `to?: DateTime`, `page: int`, `pageSize: int` (default 50)
  - **Response 200:** `{ items: [{ id, userId, userName, action, entity, entityId, oldValues (JSON string), newValues (JSON string), ipAddress, createdAt }], page, pageSize, totalCount, totalPages }` — was a bare array before this phase's backend fix (see note above)
  - **Use:** Populate `PagedTable`. `oldValues` and `newValues` are JSON strings — parse and show in `AuditDiffViewer`.
  - **Side effects:** None — read-only view

### Screen Components

- [x] `PagedTable` — columns: Timestamp, User, Action (badge: Create = green, Update = blue, Delete = red), Entity, Entity ID, IP Address
- [x] `AuditDiffViewer` — side drawer (`Sheet`); parses `oldValues`/`newValues` JSON into a keyed union diff (added/removed/changed/unchanged); two-column Before/After view (red = removed, green = added, amber = changed, grey = unchanged); truncated at 10 rows + "Show more"
- [x] Filter panel: user search autocomplete (reuses the `usersApi.list({search})` pattern from Phase 8's driver lookup), entity type selector, action filter (Create / Update / Delete), date range picker (reuses Phase 8's `DateRangePicker`)
- [x] Read-only — no actions on rows besides the diff-view trigger

---

## Phase 12 — Polish & Error Handling

### Global Error Handling

| HTTP | Code | Action |
|---|---|---|
| `401` | `UNAUTHORIZED` | Silent refresh via interceptor. If refresh fails → redirect to `/login`. |
| `403` | `FORBIDDEN` | Toast "You don't have permission for this action". |
| `404` | `NOT_FOUND` | Inline "Not found" message on the affected component. |
| `409` | `CONFLICT` | Show the `title` from RFC 7807 body. For concurrency: show diff dialog. |
| `422` | `VALIDATION_ERROR` | Show field-level errors from `errors` object under form fields. |
| `429` | `RATE_LIMITED` | Parse `Retry-After` header. Show banner in `TopBar`: "Rate limited — retry in X seconds". |
| `500` | — | "Something went wrong. Please try again." toast. Log to console. |

**Error response shape:**
```json
{
  "type": "https://tools.ietf.org/html/rfc7807",
  "title": "One sentence summary",
  "status": 422,
  "code": "VALIDATION_ERROR",
  "errors": { "fieldName": ["Error message"] }
}
```

### UI Polish

- [ ] Loading skeletons for every `PagedTable` and `GlassCard`
- [ ] Error boundary per page (not whole app) — show "Something went wrong" with retry button
- [ ] 429 `Retry-After` banner in `TopBar` (auto-dismiss when countdown expires)
- [ ] SignalR offline banner in `TopBar` (when all reconnect attempts fail) — amber banner "Real-time connection lost. Retrying…"

### Notifications (in TopBar)

- [ ] `NotificationBell` full dropdown with deep links via `relatedEntityType` + `relatedEntityId`
  - Deep link map: `Trip` → `/trips/{id}` · `Incident` → `/incidents` (detail drawer) · `Request` → `/requests`
- [ ] `GET /notifications?page=1&pageSize=10` — load latest 10 for dropdown
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** paginated notification list (same shape as documented in API #69)
- [ ] `POST /notifications/{id}/read` — mark single notification as read on click
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Errors:** `404` → silently ignore
  - **Side effects:** Remove unread dot · Decrement badge count locally
- [ ] `POST /notifications/read-all` — mark all as read
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Side effects:** Set badge to 0 · Invalidate notifications query
- [ ] `GET /notifications/unread-count` — poll every 60 s as fallback for missed SignalR
  - **Response 200:** `{ count: int }`
  - **Side effects:** Update badge count

### Broadcast Notification

- [ ] `POST /notifications/broadcast` — send broadcast notification
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Permission:** `BroadcastNotify`
  - **Request:** `{ title: string ✱, body: string ✱, targetType: string ✱, targetId?: int }`
  - **Field details:** `targetType` is `"All"`, `"Route"`, or `"User"`. When `targetType` is `Route` or `User`, `targetId` is required (route ID or user ID).
  - **Response 200:** `{ recipientCount: int }`
  - **Use:** Show confirmation: "Notification sent to {recipientCount} users."
  - **Errors:**
    - `422 VALIDATION_ERROR` → field-level errors
    - `429 RATE_LIMITED` → "Broadcast limit reached (10 per hour). Try again later."
  - **Side effects:** Toast "Broadcast sent to {recipientCount} users" · Close modal

### Health Monitoring

- [ ] `GET /health/jobs` — background job status
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Permission:** `ViewReports`
  - **Response 200:** `[{ jobName, lastRunAt, succeeded, message }]`
  - **Use:** Show in a jobs health panel (accessible from sidebar for SuperAdmin). Display job names with last run time and success/failure indicator.
  - **Side effects:** None

- [ ] Hangfire dashboard link in sidebar (SuperAdmin only) → external link to `/jobs`

---

## SignalR Setup Notes

- JWT via `accessTokenFactory: () => authStore.getState().accessToken` — library handles query string
- Reconnect policy: `withAutomaticReconnect([0, 2000, 5000, 10000, 30000])`
- On `onreconnected`: re-invoke `SubscribeToAdminFeed()` + re-subscribe to any open trip detail
- On `onclose`: set `uiStore.setSignalROffline(true)` → show topbar banner

---

## Backend Constraints (Never Break These)

| Rule | Implementation |
|---|---|
| Access tokens expire in 5 min | Axios response interceptor handles 401 → refresh → retry. Non-negotiable. |
| All lists are paginated | Every `PagedTable` always sends `page` + `pageSize`. |
| PUT Trips/Users need `If-Match` | `useRowVersion` hook, pass `rowVersion` to every PUT call. |
| DELETE Trips needs `If-Match` | Same — include `If-Match` header on trip cancellation. |
| If-Match on request approve/reject | Optional but recommended — use if `rowVersion` is available. |
| SignalR JWT via query string | `accessTokenFactory` — not Authorization header. |
| Never poll live data | Use SignalR. `refetchInterval` forbidden on tracking/ETA queries. |
| Dashboard never uploads GPS | No calls to `POST /trips/{id}/locations`. Map data from SignalR + `GET /tracking/live` only. |
| CSV export needs auth header | Fetch with Axios (`responseType: 'blob'`), not `<a href>`. |

---

## Deferred Backend Items — What Frontend Must Trigger

The following backend features are **not yet built**. Each item describes what the backend needs, what the frontend must prepare, and what will work automatically once the backend delivers.

### 1. SignalR Hub (Backend Phase 6 — entirely unbuilt)

**What's missing:** The entire `/hubs/tracking` hub. No `SubscribeToTrip`, `SubscribeToAdminFeed`, `UnsubscribeFromTrip`, and none of the 11 server-to-client events fire. This affects: Dashboard Home live map, trip detail real-time updates, alert toasts, request badge updates, incident alerts.

**What frontend must build now:**
- Implement the full `SignalRProvider` and all event handler registrations as specified — they will activate as soon as the hub is deployed.
- **Polling fallbacks while SignalR is unavailable:**
  - Dashboard Home: poll `GET /tracking/live` every 15 seconds for map markers.
  - Dashboard Home: poll `GET /dashboard/summary` every 30 seconds for KPI tiles.
  - Dashboard Home: poll `GET /dashboard/alerts` every 30 seconds for alerts.
  - Requests: poll `GET /requests/pending-count` every 60 seconds for badge.
  - Trip Detail: poll `GET /trips/{id}/location/latest` every 10 seconds for bus position.
- Wrap all polling in a `usePollingFallback` hook that disables when SignalR is connected.

**What happens automatically:** Once the backend deploys the SignalR hub, `HubConnection` will establish, event handlers will fire, and polling fallbacks should be disabled.

---

### 2. GPS Broadcast via SignalR (Backend Phase 5 → 6)

**What's missing:** When the driver posts GPS points via `POST /trips/{id}/locations`, the backend stores them but does NOT broadcast `LocationUpdated` over SignalR.

**What frontend must build now:**
- The Dashboard's live map (`GET /tracking/live`) already works via polling — it returns latest positions from the database.
- Trip Detail page should poll `GET /trips/{id}/location/latest` every 10 seconds as a fallback for the missing `LocationUpdated` events.

**What happens automatically:** Once the backend wires SignalR broadcast into location ingestion, `LocationUpdated` events will fire to all trip subscribers. The map markers will update in real-time.

---

### 3. Geofencing & ETA Engine (Backend Phase 7 — entirely unbuilt)

**What's missing:** `TripStopArrival` entity, `SegmentTravelStats`, `IGeofenceService`, `IEtaService`. The endpoints `GET /trips/{id}/eta`, `GET /trips/{id}/arrivals`, `GET /eta/segments` do not exist yet.

**What frontend must build now:**
- Build the `StopTimeline` UI (Phase 5) with a loading/empty state: "Stop arrival data not yet available".
- Build the ETA display with a placeholder: "ETA not available".
- Build the Reports Segments tab (Phase 8) with empty state: "No segment data yet. Data will appear after trips are completed and the geofencing engine is enabled."
- Wrap these API calls in try/catch that gracefully handles 404 until the endpoints are deployed.

**What happens automatically:** Once the backend delivers Phase 7, arrival data will populate the stop timeline, ETAs will appear on trip detail, and segment statistics will accumulate over time.

---

### 4. SignalR Broadcasts for Incidents, Stale Trips, Auto-Closure (Backend Phases 6, 10, 13)

**What's missing:**
- `IncidentReported` broadcast (Phase 10 → 6): admin feed won't receive real-time incident alerts
- `TripStale` broadcast (Phase 13 → 6): stale trips won't appear in real-time on the dashboard
- `TripAutoClosed` broadcast (Phase 13 → 6): auto-closures won't notify the dashboard in real-time

**What frontend must build now:**
- All event handlers are already specified — implement them, they'll activate when SignalR is ready.
- **Polling fallback:** `GET /incidents?isResolved=false&pageSize=5` every 30 seconds for the `RecentIncidentsPanel`. `GET /trips/stale` every 30 seconds for the stale trips panel.

**What happens automatically:** Once these broadcasts are wired, the dashboard will receive real-time alerts for incidents, stale trips, and auto-closures.

---

### 5. Request Approval/Rejection Notifications (Backend Phase 8 → 9)

**What's missing:** Push notification to employees when their request is approved or rejected. The notification trigger code exists but is not wired to the approval flow.

**What frontend must build now:**
- Nothing dashboard-specific — this affects the mobile app (employees receive the push).
- The dashboard's `RequestSubmitted` SignalR event (new requests from employees) is also deferred until Phase 6.

**What happens automatically:** Once wired, employees will get `Approval` type push notifications. The dashboard `RequestSubmitted` event will fire when a new request is submitted.

---

### 6. Audit Logging for Approvals, Resolutions, Replacements (Backend Phase 12)

**What's missing:** Explicit audit log entries for request approval/rejection, incident resolution, and trip replacement actions. The generic EF interceptor captures entity changes, but these business actions need richer audit entries.

**What frontend must build now:**
- Nothing — the audit log viewer (Phase 11) already displays whatever the backend writes. When richer entries are added, they will appear automatically.

**What happens automatically:** Once the backend adds explicit audit calls, approvals/rejections/resolutions will appear in the audit log with full action context.

---

### 7. Driver Deletion Block (Backend Phase 2 — unchecked)

**What's missing:** `DELETE /users/{id}` does not yet return 409 when the target user is a driver on an in-progress trip.

**What frontend must build now:**
- The `DeleteConfirmDialog` in Phase 9 (Users Management) already handles 409 errors by showing the error message inline. When the backend adds this check, the 409 error message "Cannot delete: driver has an active trip" will display automatically.

**What happens automatically:** The backend will return 409 with a clear message. The frontend dialog will show it.

---

### 8. Segment Statistics Aggregation (Backend Phase 13 → 7)

**What's missing:** `SegmentStatsAggregationJob` cannot compute per-segment durations because `TripStopArrivals` don't exist. The `SegmentTravelStats` table stays empty, so the ETA engine always falls back to OSRM estimates.

**What frontend must build now:**
- Reports Segments tab shows "No segment data yet" (already handled above in item #3).
- ETA displays show "estimated" confidence (yellow dot) — they will never show "historical" (green dot) until segment stats accumulate.

**What happens automatically:** Once `TripStopArrivals` and the aggregation job are built, segment data will populate and ETA accuracy will improve over time.
