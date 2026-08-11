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

## Phase 5 — Trip Detail (`/trips/:id`)

**Permission:** `ViewLiveMap`

### API Calls

- [ ] `GET /trips/{id}` — header info
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ tripId, routeId, routeName, busId, busPlate, driverId, driverName, tripDate, scheduledStart, actualStart, actualEnd, status, replacedTripId, rowVersion }`
  - **Use:** Populate `TripHeaderCard`. Cache `rowVersion` via `useRowVersion`. If `replacedTripId` is not null, show link to the replacement trip.
  - **Errors:**
    - `404 NOT_FOUND` → show "Trip not found" page
  - **Side effects:** Cache `rowVersion`

- [ ] `GET /trips/{id}/arrivals` — stop timeline *(⚠ backend Phase 7 — not yet available)*
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `[{ stopId, stopName, stopOrder, scheduledTime, enteredGeofenceAt, arrivedAt, leftAt, dwellSeconds, delayMinutes }]`
  - **Use:** Populate `StopTimeline` stepper. Green check = arrived, grey = pending, amber = overdue (delay > threshold). Show `delayMinutes` as "+X min" (red) or "-X min" (green, early).
  - **Side effects:** None

- [ ] `GET /trips/{id}/eta?stopId=` — ETA for a stop *(⚠ backend Phase 7 — not yet available)*
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `stopId: int`
  - **Response 200:** `{ etaMinutes, confidence, basedOnSamples, source }`
  - **Use:** Show ETA next to the stop in the timeline. Click a pending stop to see its ETA.
  - **Side effects:** None

- [ ] `GET /trips/{id}/locations?simplify=true` — GPS trail polyline
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateTime`, `to?: DateTime`, `simplify?: bool` (default true for map display)
  - **Response 200:** `[{ locationId, clientPointId, latitude, longitude, speed, heading, accuracyMeters, batteryLevel, recordedAt }]`
  - **Use:** Draw polyline on the trip map from the GPS trail. Use `simplify=true` to reduce points for rendering performance.
  - **Side effects:** Draw polyline on map

- [ ] `GET /trips/{id}/location/latest` — on SignalR reconnect only
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** single `TripLocationDto` or `null`
  - **Use:** Called only on SignalR reconnect to fill the gap. Update bus marker to the latest position.
  - **Side effects:** Update bus marker position

- [ ] `GET /trips/{id}/attendance` — attendance table
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Permission:** `ViewReports`
  - **Response 200:** `[{ userId, userName, status }]` — status: `Unknown`, `Present`, `Absent`, `NotifiedAbsence`
  - **Use:** Populate `AttendanceTable`. Status chips: Present = green, Absent = red, NotifiedAbsence = blue, Unknown = grey.
  - **Side effects:** None

- [ ] `PUT /trips/{id}/attendance` — admin edit attendance
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Permission:** `ScheduleTrips`
  - **Request:** `{ records: [{ userId: int ✱, status: string ✱ }] }` — status: `"Present"`, `"Absent"`, `"NotifiedAbsence"`
  - **Response:** `204 No Content`
  - **Use:** Editable attendance table for admins. Cannot overwrite `NotifiedAbsence` with `Absent`.
  - **Errors:**
    - `400 BAD_REQUEST` → "Invalid user IDs or status values"
    - `403 FORBIDDEN` → missing `ScheduleTrips` permission
    - `404 NOT_FOUND` → "Trip not found"
  - **Side effects:** Toast "Attendance updated" · Invalidate attendance query

- [ ] `GET /trips/{id}/ratings` — ratings panel
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Permission:** `ViewReports`
  - **Response 200:** `{ averageTripRating, averageDriverRating, totalRatings, comments: [{ userId, tripRating, driverRating, comment, createdAt }] }`
  - **Use:** Populate `RatingsPanel`. Show averages with star icons. Show individual comments in a scrollable list.
  - **Side effects:** None

- [ ] `PUT /trips/{id}` — edit scheduled trip
  - **Headers:** `Authorization: Bearer <accessToken>`, `If-Match: "<rowVersion>"` ✱
  - **Permission:** `ScheduleTrips`
  - *(see Phase 4 for full details)*
  - **Side effects:** Toast "Trip updated" · Invalidate trip detail query · Close modal

- [ ] `POST /trips/{id}/force-end` — force-end stale/in-progress trip
  - **Permission:** `ScheduleTrips`
  - *(see Phase 4 for full details)*

- [ ] `POST /trips/{id}/replace` — dispatch backup bus
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Permission:** `HandleIncidents`
  - **Request:** `{ busId: int ✱, driverId: int ✱, reason: string ✱, incidentId?: int }`
  - **Response 201:** new `TripDetailDto` (the replacement trip) with `replacedTripId` set
  - **Use:** Show success banner with link to the new replacement trip. The original trip is cancelled.
  - **Errors:**
    - `404 NOT_FOUND` → "Original trip not found"
    - `409 CONFLICT` → "Original trip is not in a replaceable state" (must be InProgress or Stale)
  - **Side effects:** Toast "Replacement trip created" · Navigate to new trip detail · Invalidate trips queries

- [ ] `POST /trips/{id}/end` — admin-initiated end
  - **Headers:** `Authorization: Bearer <accessToken>`, `Idempotency-Key: <uuid>` ✱
  - **Permission:** `ScheduleTrips`
  - **Request:** `{ latitude: decimal ✱, longitude: decimal ✱, endedAt: DateTimeOffset ✱ }`
  - **Response 200:** updated `TripDetailDto` with `status: "Completed"`
  - **Errors:**
    - `403 FORBIDDEN` → "Missing ScheduleTrips permission"
    - `409 CONFLICT` → "Trip is not in InProgress status"
  - **Side effects:** Toast "Trip ended" · Invalidate trip queries

### SignalR Events (subscribe on mount, unsubscribe on unmount)

- [ ] `SubscribeToTrip(tripId)` on mount
- [ ] `UnsubscribeFromTrip(tripId)` on unmount
- [ ] `LocationUpdated` → update map marker position (direct state, no fetch)
  - **Payload:** `{ tripId, latitude, longitude, speed, heading, recordedAt }`
- [ ] `StopArrived` → invalidate arrivals query → green checkmark on timeline
  - **Payload:** `{ tripId, stopId, arrivedAt, delayMinutes }`
- [ ] `EtaUpdated` → `setQueryData` for instant update
  - **Payload:** `{ tripId, stopId, etaMinutes, confidence, source }`
- [ ] `TripEnded` → show completion banner
  - **Payload:** `{ tripId, actualEnd }`
- [ ] `TripReplaced` → show replacement banner with link to new trip
  - **Payload:** `{ originalTripId, newTripId, reason }`
- [ ] `TripStale` → show amber stale warning banner
  - **Payload:** `{ tripId, lastSeenAt }`

### Screen Components

- [ ] `TripMap` — animated marker with `LivePulseRing`, GPS trail polyline, stop markers with geofence circles (radius from route stops)
- [ ] `StopTimeline` — vertical stepper: scheduled time, actual arrival, dwell time, delay badge (green/arrived, grey/pending, amber/overdue)
- [ ] `TripHeaderCard` — driver, bus plate, route, status chip (large), delay badge (±N min)
- [ ] `AttendanceTable` — employee name + attendance status chip. Editable if user has `ScheduleTrips` permission → inline status dropdown per row + "Save" button → `PUT /trips/{id}/attendance`
- [ ] `RatingsPanel` — avg trip + driver rating (stars), distribution bar chart, scrollable comments
- [ ] `ForceEndModal` — reason text (required) + actual end datetime
- [ ] `ReplaceBusModal` — bus picker from `GET /buses/available?at=now`, driver picker from `GET /users?role=Driver&isActive=true`, reason text, optional `incidentId` autocomplete from `GET /incidents?isResolved=false`
- [ ] `EditTripModal` — concurrency conflict shows field-level diff (from 409 response)

---

## Phase 6 — Requests Queue (`/requests`)

**Permission:** `ApproveRequests`

### API Calls

- [ ] `GET /requests?status=Pending&requestType=&routeId=&date=&search=&page=&pageSize=25` — admin request queue
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `status?: string` (`Pending`, `Approved`, `Rejected`, `Cancelled`), `requestType?: string` (`RouteChange`, `Absence`, `LateArrival`, `TemporaryStopChange`), `routeId?: int`, `date?: DateOnly`, `search?: string` (employee name), `page: int`, `pageSize: int`
  - **Response 200:** paginated list of `RequestDto`: `{ items: [{ requestId, requestType, targetDate, status, reason, userId, employeeName, adminNote, createdAt, reviewedAt, rowVersion, ... }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate `PagedTable`. Default to `status=Pending`, oldest first. Type-specific fields appear based on `requestType`.
  - **Side effects:** None

- [ ] `GET /requests/pending-count` — badge count
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ count: int }`
  - **Use:** Display as badge count on the "Requests" sidebar link and in the dashboard KPI tile.
  - **Side effects:** Update `uiStore.pendingRequestCount`

- [ ] `POST /requests/{id}/approve` — approve a pending request
  - **Headers:** `Authorization: Bearer <accessToken>`, `If-Match: "<rowVersion>"` (optional but recommended)
  - **Request:** `{ adminNote?: string }`
  - **Response 200:** updated `RequestDto` with `status: "Approved"`, `reviewedAt`
  - **Errors:**
    - `404 NOT_FOUND` → "Request not found"
    - `409 CONFLICT` → "This request has already been reviewed" (or row version mismatch). Show inline in modal.
  - **Side effects:** Toast "Request approved" · Invalidate requests query · Decrement `pendingRequestCount` · Close modal

- [ ] `POST /requests/{id}/reject` — reject a pending request
  - **Headers:** `Authorization: Bearer <accessToken>`, `If-Match: "<rowVersion>"` (optional but recommended)
  - **Request:** `{ adminNote: string ✱ }` — note is **required** for rejections
  - **Response 200:** updated `RequestDto` with `status: "Rejected"`
  - **Errors:**
    - `404 NOT_FOUND` → "Request not found"
    - `409 CONFLICT` → "This request has already been reviewed"
    - `422 VALIDATION_ERROR` → "Admin note is required for rejections"
  - **Side effects:** Toast "Request rejected" · Invalidate requests query · Decrement `pendingRequestCount` · Close modal

- [ ] `POST /requests/bulk-review` — batch approve/reject
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ requestIds: int[] ✱, decision: string ✱ ("Approve" or "Reject"), adminNote: string ✱ }`
  - **Response 200 or 207:** `{ items: [{ requestId, success: bool, error: string|null }] }`
  - **Use:** If all succeed → 200 with all `success: true`. If any fail → 207 Multi-Status. Show per-item results: green check for success, red X with error message for failures.
  - **Errors:** Per-item errors in the response (e.g. "Already reviewed")
  - **Side effects:** Toast "Reviewed {successCount} of {total} requests" · Invalidate requests query · Update `pendingRequestCount`

### SignalR Events

- [ ] `RequestSubmitted` → invalidate queries + toast + increment badge
  - **Payload:** `{ requestId, employeeName, requestType, targetDate }`

### Screen Components

- [ ] `PagedTable` — columns: Employee Name, Type (badge), Target Date, Status (chip), Submitted At, Actions (Review)
- [ ] Filter tabs: All | Route Change | Absence | Late Arrival | Stop Change
- [ ] `ReviewModal` — shows full request detail (type-specific fields), approve/reject radio, note field (required for reject, optional for approve). Uses `If-Match` from cached `rowVersion`. 409 "already reviewed" shown inline.
- [ ] `BulkReviewBar` — appears when checkboxes are selected: "Approve N" / "Reject N" buttons with shared note field. 207 response shows per-item result in a summary list.
- [ ] Empty state: green ✓ "No pending requests"

---

## Phase 7 — Incidents (`/incidents`)

**Permission:** `HandleIncidents`

### API Calls

- [ ] `GET /incidents?isResolved=false&severity=&from=&to=&routeId=&page=&pageSize=25` — incident list
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `isResolved?: bool`, `severity?: byte` (1–5), `from?: DateOnly`, `to?: DateOnly`, `routeId?: int`, `page: int`, `pageSize: int`
  - **Response 200:** paginated `IncidentSummaryDto` list
  - **Use:** Populate `PagedTable`. Severity chips: 1 = green "Low", 2 = yellow "Medium", 3 = orange "High", 4 = red "Critical", 5 = dark red "Critical". Unresolved High/Critical rows get pulsing red left border.
  - **Side effects:** None

- [ ] `GET /incidents/{id}` — detail in drawer
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ incidentId, tripId, busPlate, routeId, routeName, driverId, driverName, incidentType, severity, description, latitude, longitude, reportedAt, isResolved, resolvedBy, resolvedByName, resolvedAt, resolutionNotes }`
  - **Use:** Populate `IncidentDetailDrawer`. Show map pin at `latitude/longitude`. Show resolution section if resolved.
  - **Errors:**
    - `404 NOT_FOUND` → "Incident not found"
  - **Side effects:** None

- [ ] `POST /incidents/{id}/resolve` — mark resolved
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ resolutionNotes: string ✱ }`
  - **Response 200:** updated `IncidentDetailDto` with `isResolved: true`, `resolvedBy`, `resolvedAt`, `resolutionNotes`
  - **Errors:**
    - `404 NOT_FOUND` → "Incident not found"
    - `409 CONFLICT` → "This incident has already been resolved" — show inline in modal
    - `422 VALIDATION_ERROR` → "Resolution notes are required" (or too short)
  - **Side effects:** Toast "Incident resolved" · Invalidate incidents query · Decrement `openIncidents` in `uiStore` · Close resolve modal

- [ ] `POST /trips/{id}/replace` — dispatch backup bus (also in Phase 5)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ busId: int ✱, driverId: int ✱, reason: string ✱, incidentId: int ✱ }`
  - **Use:** Called from the incident detail drawer when dispatching a replacement bus. The `incidentId` links the replacement trip to this incident.
  - *(see Phase 5 for full details)*

### SignalR Events

- [ ] `IncidentReported` → prepend to list + toast with severity colour + audio alert if severity ≥ 3
  - **Payload:** `{ incidentId, tripId, routeName, incidentType, severity, description }`

### Screen Components

- [ ] `PagedTable` — columns: Time, Route, Trip (link), Type (badge), Severity (colour chip), Status (Open/Resolved), Actions (View / Resolve)
- [ ] `SeverityFilter` — pill buttons: All | Low | Medium | High | Critical
- [ ] `IsResolvedToggle` — "Open only" (default) / "Show all"
- [ ] Unresolved Critical/High rows → pulsing red left border
- [ ] `IncidentDetailDrawer` — right slide-over: map with pin at incident location, incident description, trip + route + driver info, resolution form (if unresolved), "Dispatch Backup Bus" CTA button (opens `ReplaceBusModal`)
- [ ] `ResolveModal` — resolution notes text area (required, min length). 409 already-resolved shown inline.
- [ ] `ReplaceBusModal` — bus picker (from `GET /buses/available?at=now`), driver picker (from `GET /users?role=Driver&isActive=true`), reason text, `incidentId` auto-filled from current incident

---

## Phase 8 — Reports (`/reports`)

**Permission:** `ViewReports`

### API Calls

- [ ] `GET /reports/punctuality?from=&to=` — Punctuality tab
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`, `format?: string` (`json` default, `csv` for export)
  - **Response 200:** `{ totalTrips, onTimeTrips, onTimeRate (0–1), averageDelayMinutes, byRoute: [{ routeId, routeName, onTimeRate, avgDelayMinutes }] }`
  - **Use:** Show `onTimeRate` as percentage in a `GlassCard`. Render `byRoute` as a Recharts `BarChart` with on-time rate per route. Click a bar → drill into `GET /reports/routes/{id}`.
  - **Side effects:** None

- [ ] `GET /reports/routes/{id}?from=&to=` — per-route drill down
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`, `format?: string`
  - **Response 200:** `{ routeId, routeName, totalTrips, onTimeRate, byStop: [{ stopId, stopName, avgDelayMinutes }] }`
  - **Use:** Show per-stop delay breakdown as a horizontal bar chart. Identify problematic stops.
  - **Side effects:** None

- [ ] `GET /reports/drivers/{id}?from=&to=` — per-driver drill down
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`, `format?: string`
  - **Response 200:** `{ driverId, driverName, totalTrips, onTimeRate, averageDelayMinutes, incidentCount, averageRating }`
  - **Use:** Show driver performance card with all metrics.
  - **Errors:**
    - `404 NOT_FOUND` → "Driver not found"
  - **Side effects:** None

- [ ] `GET /drivers/{id}/rating-summary?from=&to=` — driver rating distribution
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`
  - **Response 200:** `{ averageDriverRating, totalRatings, distribution: { "1": int, "2": int, "3": int, "4": int, "5": int } }`
  - **Use:** Show star distribution bar chart in driver detail view. Average rating as large number with star icon.
  - **Side effects:** None

- [ ] `GET /reports/attendance?routeId=&groupBy=day&from=&to=` — Attendance tab
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `routeId?: int`, `groupBy?: string` (`day` default, `route`), `from?: DateOnly`, `to?: DateOnly`, `format?: string`
  - **Response 200:** `{ totalRecords, presentCount, absentCount, notifiedAbsenceCount, attendanceRate (0–1), groups: [{ groupKey, present, absent, notifiedAbsence }] }`
  - **Use:** Render `groups` as a Recharts `LineChart` (grouped by day) or `BarChart` (grouped by route). Show `attendanceRate` as percentage KPI card.
  - **Side effects:** None

- [ ] `GET /reports/incidents?from=&to=` — Incidents tab
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`, `format?: string`
  - **Response 200:** `{ totalIncidents, openIncidents, meanTimeToResolutionMinutes, byType: [{ type, count }], bySeverity: [{ severity, count }] }`
  - **Use:** Render `byType` as a `PieChart`, `bySeverity` as a `BarChart`. Show `meanTimeToResolutionMinutes` as a stat card.
  - **Side effects:** None

- [ ] `GET /eta/segments` — Segments tab *(⚠ backend Phase 7 — not yet available)*
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** learned travel times table by segment + hour slot
  - **Use:** Display as a data table with from-stop, to-stop, day-of-week, hour, average minutes, P85 minutes, sample count.
  - **Side effects:** None

- [ ] CSV Export — append `?format=csv` to any report endpoint
  - **Implementation:** Fetch with Axios (to include auth header), receive as Blob, create a temporary URL, trigger download. Do NOT use `<a href>` — the auth header would be missing.
  - **Side effects:** File download triggered in browser

### Screen Components

- [ ] Tab bar: Punctuality | Attendance | Incidents | Segments
- [ ] `DateRangePicker` — shared, synced to URL params (`from`, `to`)
- [ ] `ExportButton` — constructs CSV URL, fetches with Axios (`responseType: 'blob'`), triggers Blob download
- [ ] **Punctuality tab:** on-time rate `GlassCard`, Recharts `BarChart` by route, clickable → route detail
- [ ] **Attendance tab:** Recharts `LineChart` grouped by day/week, route filter dropdown
- [ ] **Incidents tab:** `PieChart` by type, `BarChart` by severity, mean-time-to-resolution stat card
- [ ] **Segments tab:** learned travel times table by segment + hour slot *(show "No segment data yet" until backend delivers Phase 7)*
- [ ] Driver lookup — search by name/number → `GET /reports/drivers/{id}` → rating distribution (`GET /drivers/{id}/rating-summary`) + punctuality

---

## Phase 9 — Users Management (`/users`)

**Permission:** `ManageUsers` (SuperAdmin has all permissions implicitly)

### API Calls

- [ ] `GET /users?role=&search=&isActive=&page=&pageSize=25` — user list
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `search?: string` (name or employee number), `role?: string` (`Employee`, `Driver`, `Admin`, `SuperAdmin`), `isActive?: bool`, `page: int`, `pageSize: int`
  - **Response 200:** `{ items: [{ userId, employeeNumber, fullName, phoneNumber, role, isActive, lastLoginAt }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate `PagedTable`. Role badges: SuperAdmin = purple, Admin = blue, Driver = amber, Employee = grey.
  - **Side effects:** None

- [ ] `GET /users/{id}` — user detail
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ userId, employeeNumber, fullName, phoneNumber, role, permissions[], defaultStopId, canSelectOwnRoute, isActive, lastLoginAt, createdAt, rowVersion }`
  - **Use:** Populate edit form. Cache `rowVersion` via `useRowVersion`.
  - **Errors:**
    - `403 FORBIDDEN` → "Accessing another user without ManageUsers permission"
    - `404 NOT_FOUND` → "User not found"
  - **Side effects:** Cache `rowVersion`

- [ ] `POST /users` — create a new user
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
    - `409 CONFLICT` → "An employee with this number already exists" — show inline under employee number field
    - `422 VALIDATION_ERROR` → field-level errors
  - **Side effects:** Toast "User created" · Invalidate users query · Close modal

- [ ] `PUT /users/{id}` — edit user
  - **Headers:** `Authorization: Bearer <accessToken>`, `If-Match: "<rowVersion>"` ✱
  - **Request:** `{ fullName: string ✱, phoneNumber?: string, roleName: string ✱, defaultStopId?: int, canSelectOwnRoute: bool ✱, isActive: bool ✱ }`
  - **Response 200:** updated `UserDetailDto` with new `rowVersion`
  - **Errors:**
    - `400 IF_MATCH_REQUIRED` → missing `If-Match` header (frontend bug)
    - `403 FORBIDDEN` → "Only SuperAdmin can promote to SuperAdmin role"
    - `409 CONFLICT` → row version mismatch (concurrent edit). Show conflict dialog.
    - `422 VALIDATION_ERROR` → field-level errors
  - **Side effects:** Toast "User updated" · Invalidate users query · Close modal · Update `useRowVersion` cache

- [ ] `DELETE /users/{id}` — soft delete
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Errors:**
    - `404 NOT_FOUND` → "User not found"
    - `409 CONFLICT` → "Cannot delete: user has active trips or other dependencies" — show in confirm dialog as error
  - **Side effects:** Toast "User removed" · Invalidate users query · Close confirm dialog

- [ ] `GET /permissions` — permission catalogue for checkbox grid
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `[{ permissionId, permissionKey, description }]`
  - **Use:** Render as checkbox grid in `PermissionsModal`. 11 permissions total.
  - **Side effects:** Cache locally (1 hour)

- [ ] `GET /users/{id}/permissions` — current permissions for an admin user
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ userId, permissionKeys: string[] }`
  - **Use:** Pre-check boxes in the permissions modal.
  - **Side effects:** None

- [ ] `PUT /users/{id}/permissions` — replace permission set (SuperAdmin only)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ permissionKeys: string[] ✱ }` — array of permission keys to assign (replaces all existing)
  - **Response 200:** updated permissions object
  - **Errors:**
    - `400 BAD_REQUEST` → "Unknown permission key" — one of the keys doesn't exist
    - `404 NOT_FOUND` → "User not found"
  - **Side effects:** Toast "Permissions updated" · Close modal

- [ ] `GET /users/{id}/routes` — routes assigned to a user
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `[{ routeId, routeName, direction }]`
  - **Use:** Pre-populate route assignment modal.
  - **Side effects:** None

- [ ] `PUT /users/{id}/routes` — replace route assignments
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ routeIds: int[] ✱ }`
  - **Response 200:** updated route list
  - **Errors:**
    - `404 NOT_FOUND` → "User or route not found"
  - **Side effects:** Toast "Routes updated" · Close modal

- [ ] `GET /routes` + `GET /stops` — for route/stop assignment pickers
  - *(see Phase 3A for full details)*

### Screen Components

- [ ] `PagedTable` — columns: Employee No., Name, Role (badge), Active (green/grey), Last Login, Actions (Edit / Permissions / Routes / Delete)
- [ ] Role filter tabs: All | Admin | Driver | Employee
- [ ] `UserFormModal` — create/edit; role selector hides SuperAdmin for non-SA users; E.164 phone validation; `defaultStopId` autocomplete from `GET /stops`; 409 duplicate employee number shown inline
- [ ] `PermissionsModal` — 11 checkbox grid (from `GET /permissions`); confirm dialog warns "This changes what the admin can do"; note "SuperAdmin always has all permissions" shown for SuperAdmin users
- [ ] `RouteAssignmentModal` — multi-select from `GET /routes`, add/remove routes. Validates stop belongs to route.
- [ ] `DeleteConfirmDialog` — 409 "user has active dependencies" shown as error inside dialog

---

## Phase 10 — Settings (`/settings`)

**Permission:** SuperAdmin only

### API Calls

- [ ] `GET /settings` — load current system settings
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ delayAlertThresholdMinutes, defaultGeofenceRadius, locationIntervalSeconds, ratingWindowHours, etaCacheSeconds }`
  - **Use:** Populate form fields with current values.
  - **Side effects:** None

- [ ] `PUT /settings` — save settings (all fields optional — omit to keep current value)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ delayAlertThresholdMinutes?: int, defaultGeofenceRadius?: int, locationIntervalSeconds?: int, ratingWindowHours?: int, etaCacheSeconds?: int }`
  - **Response 200:** updated `SettingsDto`
  - **Errors:**
    - `400 BAD_REQUEST` → "Invalid value" (e.g. negative number)
  - **Side effects:** Toast "Settings saved" · Optimistic update → rollback on error

### Screen Components

- [ ] `SettingsForm` — React Hook Form + Zod; number inputs with validation per setting
- [ ] Save per section (not global save)
- [ ] Optimistic update → rollback on error
- [ ] `accessTokenMinutes` shown as read-only info (changing requires redeploy)

| Setting | Input Type | Validation |
|---|---|---|
| `delayAlertThresholdMinutes` | Number | ≥ 1 |
| `defaultGeofenceRadius` | Number | 100–2000 |
| `locationIntervalSeconds` | Number | ≥ 5 |
| `ratingWindowHours` | Number | ≥ 1 |
| `etaCacheSeconds` | Number | ≥ 5 |

---

## Phase 11 — Audit Logs (`/audit-logs`)

**Permission:** `ViewAuditLogs`

### API Calls

- [ ] `GET /audit-logs?userId=&entity=&entityId=&action=&from=&to=&page=&pageSize=50` — audit trail
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `userId?: int` (filter by acting user), `entity?: string` (e.g. `User`, `Trip`, `Bus`, `Route`, `Stop`, `Settings`), `entityId?: string`, `action?: string` (`Create`, `Update`, `Delete`), `from?: DateTime`, `to?: DateTime`, `page: int`, `pageSize: int` (default 50)
  - **Response 200:** `{ items: [{ id, userId, userName, action, entity, entityId, oldValues (JSON string), newValues (JSON string), ipAddress, createdAt }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate `PagedTable`. `oldValues` and `newValues` are JSON strings — parse and show in `AuditDiffViewer`.
  - **Side effects:** None — read-only view

### Screen Components

- [ ] `PagedTable` — columns: Timestamp, User, Action (badge: Create = green, Update = blue, Delete = red), Entity, Entity ID, IP Address
- [ ] `AuditDiffViewer` — expandable row or side drawer; parse `oldValues` and `newValues` JSON; two-column diff view (red = removed, green = added, grey = unchanged); truncate at 10 keys + "Show more"
- [ ] Filter panel: user search autocomplete, entity type selector, action filter (Create / Update / Delete), date range picker
- [ ] Read-only — no actions on rows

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
