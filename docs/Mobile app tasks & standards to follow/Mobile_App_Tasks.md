# Mobile App — Implementation Tasks
## MCV Smart Bus System (Flutter)

**Base URL:** `http://localhost:5297/api/v1`
**Real-time:** SignalR at `ws://localhost:5297/hubs/tracking`
**Users:** Employee (passenger) · Driver

---

## Phase 0 — Project Setup ✅

- [x] Create Flutter project `mcvbus_mobile`
- [x] Add dependencies: `dio`, `flutter_secure_storage`, `web_socket_channel` (custom SignalR — no null-safe package exists), `flutter_map`, `latlong2`, `geolocator`, `sqflite`, `riverpod` + `flutter_riverpod`, `go_router`, `firebase_messaging`, `flutter_local_notifications`
- [x] Set up folder structure: `lib/api/`, `lib/screens/`, `lib/widgets/`, `lib/models/`, `lib/services/`, `lib/store/`, `lib/db/`, `lib/router/`, `lib/utils/`
- [x] Create `ApiClient` (Dio) via `buildDio()` factory with base URL and timeout
- [x] Add request interceptor — attach `Authorization: Bearer <token>` (`AuthInterceptor`)
- [x] Add response interceptor — on 401 → silent refresh → retry → on fail → logout (`RefreshInterceptor` with promise-lock queue)
- [x] Store access token in memory (Riverpod `AuthState`), refresh token in `flutter_secure_storage` (key `mcvbus_rt`)
- [x] Create app boot logic: `SplashScreen` → `AuthService.tryRestoreSession()` → navigate to role-based home or login
- [x] Configure Firebase (placeholder `google-services.json` / `GoogleService-Info.plist` added; run `flutterfire configure` to replace)
- [x] Set up `go_router` with all routes declared (`appRouterProvider`, role-based redirect)

---

## Phase 1 — Auth ✅

### API Calls

- [x] `POST /auth/login` — login with employee number + password + fcmToken
  - **Request:** `{ employeeNumber: string ✱, password: string ✱, fcmToken?: string, deviceInfo?: string }`
  - **Response 200:** `{ accessToken, refreshToken, expiresIn: 300, user: { userId, fullName, employeeNumber, role, permissions[], defaultStopId, canSelectOwnRoute } }`
  - **Use:** Store `accessToken` in memory, `refreshToken` in `flutter_secure_storage`. Route to Employee or Driver home based on `user.role`. Save full `user` object to auth store. Pass Firebase token as `fcmToken` and device model string as `deviceInfo`.
  - **Errors:**
    - `403 FORBIDDEN` → "Invalid employee number or password" (inline under fields). If user exists but `IsActive = false`: "Your account has been deactivated. Contact your administrator."
    - `422 VALIDATION_ERROR` → Show field-level errors from `errors` object (e.g. "Employee number is required")
    - `429 RATE_LIMITED` → "Too many attempts. Try again in X minutes." Parse `Retry-After` header for countdown.
  - **Side effects:** Navigate → role-based home · Start SignalR connection if Employee

- [x] `POST /auth/refresh` — silent token rotation (single-use)
  - **Request:** `{ refreshToken: string ✱ }` — send the stored refresh token
  - **Response 200:** `{ accessToken, refreshToken, expiresIn: 300, user: { userId, fullName, employeeNumber, role, permissions[], defaultStopId, canSelectOwnRoute } }`
  - **Use:** Replace both tokens in storage. Update `user` in auth store. This is called by the Dio interceptor on 401 responses — NOT by user action.
  - **Errors:**
    - `401 UNAUTHORIZED` → Refresh token expired or revoked. Clear all storage → navigate to login screen.
  - **Side effects:** Retry the original failed request with new access token. If refresh itself fails → full logout.

- [x] `POST /auth/logout` — revoke refresh token + clear FCM token
  - **Request:** `{ refreshToken: string ✱ }` — send the stored refresh token
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Use:** Server revokes the refresh token. The access token remains valid for up to 5 minutes but is discarded locally.
  - **Errors:**
    - `401 UNAUTHORIZED` → Token already expired. Proceed with local cleanup anyway.
  - **Side effects:** Clear `accessToken` from memory · Clear `refreshToken` from secure storage · Clear user from auth store · Disconnect SignalR · Navigate → login screen

- [x] `GET /auth/me` — load current user profile on boot
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ userId, fullName, employeeNumber, role, permissions[], defaultStopId, canSelectOwnRoute }`
  - **Use:** Refresh the local user object in auth store. Called on app boot after successful token refresh to ensure user data is current.
  - **Errors:**
    - `401 UNAUTHORIZED` → Token invalid. Trigger refresh flow.
  - **Side effects:** Update auth store with fresh user data

### Screens

- [x] **Splash screen** — MCV logo + amber pulse animation → auto-navigate after 1.5 s
- [x] **Login screen** — employee number + password fields, amber "Sign In" button
- [x] Handle `INVALID_CREDENTIALS` → inline error under password field
- [x] Handle `ACCOUNT_DEACTIVATED` → banner error at top of form
- [x] Handle 429 rate limit → "Too many attempts, try again in N minutes"
- [x] Store user role on login → route to Employee home or Driver home

---

## Phase 2 — Employee: Track My Bus (Home Screen) ✅

**Most important screen in the app.**

### API Calls

- [x] `GET /trips/active` — get the trip currently serving the employee's route
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ tripId, busPlate, driverName, status, scheduledStart }` or `null` if no active trip
  - **Use:** If a trip is returned, display the live tracking view. If `null`, show "No active trip for your route" empty state. Use `tripId` to subscribe to SignalR and to poll for location.
  - **Errors:**
    - `401` → refresh token flow
  - **Side effects:** On success with trip → subscribe to SignalR group `trip-{tripId}` · Start polling fallback

- [x] `GET /trips/{id}/location/latest` — current bus position (polling fallback)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ locationId, clientPointId, latitude, longitude, speed, heading, accuracyMeters, batteryLevel, recordedAt }` or `null` if no points yet
  - **Use:** Move bus marker to `(latitude, longitude)`. Show speed value. Use `recordedAt` to calculate "last updated X seconds ago". Use as fallback when SignalR reconnects to fill the gap.
  - **Errors:**
    - `404` → trip not found or ended
  - **Side effects:** Update bus marker position on map · Update "last seen" timestamp

- [x] `GET /trips/{id}/eta?stopId={stopId}` — ETA to my stop *(⚠ backend Phase 7 — not yet available)*
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `stopId` = the employee's `defaultStopId` from auth store
  - **Response 200:** `{ etaMinutes, confidence, basedOnSamples, source }` where `source` is `"historical"` or `"routing"`
  - **Use:** Display `etaMinutes` as the large ETA number. Show confidence indicator: green dot if `source == "historical"` (learned), yellow dot if `source == "routing"` (estimated from OSRM).
  - **Errors:**
    - `404` → trip or stop not found
  - **Side effects:** Update ETA display · Update confidence indicator colour

### SignalR

- [x] Connect to `/hubs/tracking` with `?access_token=` query param
- [x] Call `SubscribeToTrip(tripId)` on connection
- [x] Handle `LocationUpdated` → move bus marker smoothly on map
  - **Payload:** `{ tripId, latitude, longitude, speed, heading, recordedAt }`
  - **Action:** Animate marker from current position to new `(latitude, longitude)`. Update speed display.
- [x] Handle `EtaUpdated` → refresh ETA display
  - **Payload:** `{ tripId, stopId, etaMinutes, confidence, source }`
  - **Action:** If `stopId` matches my stop, update the ETA number and confidence dot colour.
- [x] Handle `StopArrived` → update stop progress dots
  - **Payload:** `{ tripId, stopId, arrivedAt, delayMinutes }`
  - **Action:** Mark the stop as "arrived" (amber dot). Advance the "bus is X stops away" counter.
- [x] Handle `TripEnded` → show "Trip completed" state
  - **Payload:** `{ tripId, actualEnd }`
  - **Action:** Show "Trip completed" banner. Remove bus marker. Offer rating prompt if employee.
- [x] Handle `TripStarted` → show bus marker, clear "no active trip" state
  - **Payload:** `{ tripId, driverName, busPlate, routeName }`
  - **Action:** Transition from "No active trip" empty state to live tracking view. Place bus marker.
- [x] Handle `TripStale` → show "Bus signal lost" warning
  - **Payload:** `{ tripId, lastSeenAt }`
  - **Action:** Show amber warning banner: "Bus signal lost. Last seen X minutes ago."
- [x] Handle `TripAutoClosed` → show "Trip ended automatically"
  - **Payload:** `{ tripId, closedAt }`
  - **Action:** Show "Trip ended automatically" banner. Remove bus marker.
- [x] On reconnect → call `GET /trips/{id}/location/latest` to fill the gap

### Screen

- [x] Full-screen dark map (MapLibre / flutter_map with OSM dark tiles)
- [x] Amber pulsing marker on bus position
- [x] Blue marker on my stop
- [x] Blue route polyline
- [x] Draggable bottom glass sheet showing:
  - Bus plate + driver name (from `GET /trips/active` response)
  - ETA in minutes (large number, JetBrains Mono)
  - Confidence indicator (green dot = historical, yellow = estimated)
  - "Bus is X stops away" text
  - Stop progress dots (passed = amber, current = blue, remaining = grey)
- [x] Top bar: route name + status chip
- [x] Handle no active trip → "No active trip for your route" empty state

---

## Phase 3 — Employee: Notifications ✅

### API Calls

- [x] `GET /notifications?isRead=false&page=1&pageSize=25` — notification list
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `isRead?: bool`, `type?: string` (one of `Arrival`, `Delay`, `Incident`, `Approval`, `Reminder`, `Broadcast`), `page: int`, `pageSize: int`
  - **Response 200:** `{ items: [{ notificationId, notificationType, title, body, relatedEntityType, relatedEntityId, isRead, createdAt }], page, pageSize, totalCount, totalPages }`
  - **Use:** Render list grouped by date. Use `notificationType` for the icon colour: Arrival = green, Delay = amber, Incident = red, Approval = blue, Reminder = grey, Broadcast = purple. Use `relatedEntityType` + `relatedEntityId` for deep-link navigation on tap.
  - **Errors:**
    - `401` → refresh token flow
  - **Side effects:** None

- [x] `GET /notifications/unread-count` — badge count
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ count: int }`
  - **Use:** Display `count` as badge on the Notifications tab in bottom navigation. If `count == 0`, hide the badge.
  - **Side effects:** Update badge in bottom nav bar

- [x] `POST /notifications/{id}/read` — mark single read
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Use:** Called when user taps a notification. Remove the unread blue dot.
  - **Errors:**
    - `404 NOT_FOUND` → notification not found or belongs to another user. Silently ignore.
  - **Side effects:** Decrement unread badge count locally · Remove blue dot from the tapped item

- [x] `POST /notifications/read-all` — mark all read
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Use:** Called when user taps "Mark all read" button.
  - **Side effects:** Set unread badge to 0 · Remove all blue dots · Refresh notification list

### Firebase

- [x] Handle FCM push notification in foreground → show local notification
- [x] Handle FCM tap → deep link to related entity (trip, request, incident)
  - Deep link map: `relatedEntityType == "Trip"` → trip detail · `"Request"` → my requests · `"Incident"` → (driver only) active trip
- [x] Update FCM token on login via `fcmToken` field in login request
- [x] On token refresh (Firebase callback) → call `PATCH /users/{id}/fcm-token`

### Screen

- [x] List grouped by Today / Yesterday / Earlier
- [x] Each item: colored icon by type, title, body, time, unread blue dot
- [x] Tap → navigate to related screen via `relatedEntityType` + `relatedEntityId`
- [x] "Mark all read" button top right
- [x] Empty state: "No notifications yet"

---

## Phase 4 — Employee: Requests ✅

### API Calls

- [x] `POST /requests` — submit new request (4 types)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ requestType: string ✱, targetDate: DateOnly ✱, reason?: string, requestedRouteId?: int, requestedStopId?: int, absenceReason?: string, expectedArrivalTime?: TimeOnly, targetStopId?: int }`
  - **Conditional fields by type:**
    - `RouteChange` → requires `requestedRouteId` ✱ + `requestedStopId` ✱ (the new route and stop)
    - `Absence` → requires `absenceReason` ✱ (one of `Sick`, `Personal`, `Other`)
    - `LateArrival` → requires `expectedArrivalTime` ✱ (e.g. `"08:30:00"`)
    - `TemporaryStopChange` → requires `targetStopId` ✱ (the temporary boarding stop)
  - **Response 201:** Full `RequestDto` with `requestId`, `status: "Pending"`, `createdAt`
  - **Use:** Show success toast "Request submitted". Navigate back to My Requests list. The new request appears at the top with "Pending" status.
  - **Errors:**
    - `409 DUPLICATE_REQUEST` → "You already have a pending request for this date"
    - `422 VALIDATION_ERROR` → Show field-level errors (e.g. "Stop must belong to the requested route")
  - **Side effects:** Toast "Request submitted" · Navigate back to My Requests · Invalidate requests cache

- [x] `GET /requests/my?page=1&pageSize=25` — my request history
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `status?: string` (`Pending`, `Approved`, `Rejected`, `Cancelled`), `from?: DateOnly`, `to?: DateOnly`, `page: int`, `pageSize: int`
  - **Response 200:** `{ items: [{ requestId, requestType, targetDate, status, reason, adminNote, createdAt, reviewedAt, rowVersion }], page, pageSize, totalCount, totalPages }`
  - **Use:** Display in list with status chips: Pending = amber, Approved = green, Rejected = red, Cancelled = grey. Show `adminNote` if present (for approved/rejected).
  - **Side effects:** None

- [x] `DELETE /requests/{id}` — withdraw pending request
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response:** `204 No Content`
  - **Use:** Remove the request from the active list or change its status chip to "Cancelled".
  - **Errors:**
    - `403 FORBIDDEN` → "This request belongs to another employee" (should not happen in normal flow)
    - `404 NOT_FOUND` → "Request not found" (already withdrawn or deleted)
    - `409 CONFLICT` → "This request has already been reviewed and cannot be withdrawn"
  - **Side effects:** Toast "Request withdrawn" · Remove from active list or update status · Invalidate requests cache

- [x] `GET /routes` — route list for request form pickers
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `direction?: byte` (1 = inbound, 2 = outbound), `isActive?: bool`
  - **Response 200:** `{ items: [{ routeId, routeName, direction, isActive }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate route dropdown in RouteChange request form. Filter to `isActive: true`.
  - **Side effects:** None

- [x] `GET /routes/{id}` — route detail with stops (for route change request flow)
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ routeId, routeName, direction, isActive, stops: [{ routeStopId, stopId, stopName, stopOrder, scheduledTime }] }`
  - **Use:** When user selects a route in the RouteChange form, fetch its stops to populate the stop picker. Only show stops belonging to the selected route.
  - **Errors:**
    - `404 NOT_FOUND` → "Route not found"
  - **Side effects:** Populate stop picker with the route's stops

- [x] `GET /stops` — stop list for request form pickers
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `search?: string`, `page?: int`, `pageSize?: int`
  - **Response 200:** `{ items: [{ stopId, stopName, latitude, longitude, geofenceRadius }], page, pageSize, totalCount, totalPages }`
  - **Use:** Populate stop picker in TemporaryStopChange request form.
  - **Side effects:** None

### Screen: My Requests

- [x] Tab bar: Active | History
- [x] Request card: type icon + badge, target date, status chip (Pending = amber, Approved = green, Rejected = red, Cancelled = grey), reason snippet
- [x] Withdraw button on Pending requests (with confirm dialog: "Are you sure you want to withdraw this request?")
- [x] FAB: "+ New Request"

### Screen: New Request Flow (3 steps)

- [x] Step 1 — Select type (4 large icon cards):
  - Route Change (`requestType: "RouteChange"`) → needs `requestedRouteId` + `requestedStopId`
  - Absence (`requestType: "Absence"`) → needs `targetDate` + `absenceReason`
  - Late Arrival (`requestType: "LateArrival"`) → needs `expectedArrivalTime`
  - Stop Change (`requestType: "TemporaryStopChange"`) → needs `targetStopId`
- [x] Step 2 — Fill details:
  - Date picker for `targetDate` (must be today or future)
  - Route dropdown from `GET /routes` (for RouteChange)
  - Stop dropdown from `GET /routes/{id}` stops (for RouteChange — filtered to selected route)
  - Stop dropdown from `GET /stops` (for TemporaryStopChange)
  - Absence reason radio: Sick / Personal / Other (for Absence)
  - Time picker for `expectedArrivalTime` (for LateArrival)
- [x] Step 3 — Confirm + reason text field (optional free text)
- [x] Submit → `POST /requests` → success toast → back to My Requests
- [x] Handle `DUPLICATE_REQUEST` 409 → "You already have a pending request for this date"

---

## Phase 5 — Employee: Trip History & Ratings ✅

### API Calls

- [x] `GET /trips/my` — employee's trip history *(Note: Employee role uses this for their assigned route's trips; backend filters by the employee's route assignments)* — **backend fix required:** this endpoint was Driver-only (`[Authorize(Policy = "Role:Driver")]`); added `ITripService.GetMyTripsForEmployeeAsync` (filters by `EmployeeRoutes`) and branched `TripsController.GetMyTrips` by role.
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from?: DateOnly`, `to?: DateOnly`
  - **Response 200:** Array of `TripSummaryDto`: `[{ tripId, routeId, routeName, busId, busPlate, driverId, driverName, tripDate, scheduledStart, actualStart, actualEnd, status }]`
  - **Use:** Display chronological list. Calculate delay from `scheduledStart` vs `actualStart`. Show status chips: Completed = green, Cancelled = grey, InProgress = blue.
  - **Side effects:** None

- [x] `GET /trips/{id}` — trip detail
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ tripId, routeId, routeName, busId, busPlate, driverId, driverName, tripDate, scheduledStart, actualStart, actualEnd, status, replacedTripId, rowVersion }`
  - **Use:** Show full trip detail including route, bus, driver, times, and delay calculation.
  - **Errors:**
    - `404 NOT_FOUND` → "Trip not found"
  - **Side effects:** None

- [x] `GET /trips/{id}/arrivals` — stop timeline *(⚠ backend Phase 7 — not yet available)* — frontend built per the deferred-item spec: `TripsApi.getArrivals()` swallows the 404 into `[]`, screen shows "Arrival data not yet available." Will populate automatically once Phase 7 ships.
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** Array of `[{ stopId, stopName, stopOrder, scheduledTime, enteredGeofenceAt, arrivedAt, leftAt, dwellSeconds, delayMinutes }]`
  - **Use:** Render vertical stop timeline. Green check = arrived, amber clock = delayed, grey = not reached.
  - **Side effects:** None

- [x] `POST /trips/{id}/ratings` — submit rating after trip
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ tripRating: byte ✱ (1–5), driverRating: byte ✱ (1–5), comment?: string }`
  - **Response:** `204 No Content`
  - **Use:** Show success animation. Dismiss the rating modal.
  - **Errors:**
    - `400 BAD_REQUEST` → "Rating window has closed" — the 48-hour window after trip completion has passed. *(Actual backend behavior: `ConflictException` → `409 CONFLICT`, not `400`; frontend reads `code`/`title` off the response body regardless of status, so this works either way.)*
    - `404 NOT_FOUND` → "Trip not found"
    - `409 ALREADY_RATED` → Dismiss silently (user already rated, probably a double-tap)
  - **Side effects:** Dismiss rating modal · Show success animation · Navigate back to trip history

### Screen: Trip History

- [x] Chronological list: date, route name, status chip, delay (green = on time / early, red = late, with ±N min)
- [x] Tap → trip detail with stop timeline (from `GET /trips/{id}/arrivals`)

### Screen: Rate Trip (post-trip modal)

- [ ] Triggered by FCM push after trip completes (notification type `Reminder`) — **not wired yet.** Entry point today is a manual "Rate This Trip" button on a completed trip's detail screen; deep-linking the FCM `Reminder` tap straight into this sheet is still open (Phase 3's notification tap handler routes `"Trip"` to trip detail, not directly to the rating sheet).
- [x] Two rating rows: "Rate the trip" + "Rate the driver" (1–5 amber stars)
- [x] Optional comment field (max 500 chars)
- [x] Submit → success animation → dismiss *(snackbar confirmation, not an animation)*
- [x] Handle `ALREADY_RATED` 409 → dismiss silently
- [ ] Handle `RATING_WINDOW_CLOSED` 400 → show "Rating window has closed" and dismiss — **implemented differently:** shows the server's error title inline in the still-open sheet (so the user isn't stuck if it was a different conflict, e.g. "not marked Present") rather than auto-dismissing.

---

## Phase 6 — Driver: My Schedule ✅

### API Calls

- [x] `GET /trips/my?from=today&to=today` — today's schedule
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Query:** `from: DateOnly` (today), `to: DateOnly` (today, or today + 6 for weekly view)
  - **Response 200:** Array of `TripSummaryDto`: `[{ tripId, routeId, routeName, busId, busPlate, driverId, driverName, tripDate, scheduledStart, actualStart, actualEnd, status }]`
  - **Use:** Display as timeline cards. Current/next trip (status = `Scheduled` with nearest `scheduledStart`) highlighted with amber left border. Show `routeName`, departure time from `scheduledStart`, `busPlate`. Passenger count: not directly available from this endpoint — fetch from trip detail or attendance.
  - **Side effects:** None

- [ ] `GET /trips/{id}` — trip detail before starting — **not wired yet.** `TripsApi.getTripDetail()` already exists (built for Phase 5), but nothing calls it from this phase: the schedule card taps straight through to the Phase 7 Trip Start placeholder without an intermediate detail fetch. Belongs to Phase 7's real Trip Start screen once it exists.
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** Full `TripDetailDto` (see Phase 5 above)
  - **Use:** Show trip details before the driver starts it: route, bus, schedule time.
  - **Side effects:** Cache `rowVersion` for potential future edits

### Screen

- [x] Today's trips as timeline cards
- [x] Current/next trip highlighted with amber left border
- [x] Each card: route name, departure time, bus plate
- [x] Tap → Trip Start screen (Phase 7) — navigates to the existing placeholder route, passing the tapped trip's id as `extra` so Phase 7 has it ready

---

## Phase 7 — Driver: Trip Lifecycle ✅

### API Calls

- [x] `POST /trips/{id}/start` — start trip
  - **Headers:** `Authorization: Bearer <accessToken>`, `Idempotency-Key: <uuid>` ✱
  - **Request:** `{ latitude: decimal ✱, longitude: decimal ✱, startedAt: DateTimeOffset ✱ }`
  - **Use:** Get current GPS position from device. Generate a UUID v4 for `Idempotency-Key` and store it locally — if the request fails and is retried, reuse the same key. Send device timestamp as `startedAt`.
  - **Response 200:** `{ tripId, status: "InProgress", actualStart, delayMinutes, hubGroup: "trip-101", stops: [{ stopId, stopOrder, latitude, longitude, geofenceRadius }] }`
  - **Use:** Navigate to Active Trip screen. Use `stops` array for geofence markers on the map. Use `hubGroup` as the SignalR group name. Store `delayMinutes` for display.
  - **Errors:**
    - `403 FORBIDDEN` → "You are not the assigned driver for this trip"
    - `409 TRIP_ALREADY_STARTED` → Navigate to Active Trip directly (idempotent — trip was already started, possibly by a previous attempt)
    - `409 TRIP_NOT_SCHEDULED` → "This trip cannot be started" (cancelled or already completed)
  - **Side effects:** Navigate → Active Trip screen · Start foreground location service · Start heartbeat timer · Connect to SignalR group
  - **Verified live:** response shape, request field names, and both error codes confirmed against the running backend byte-for-byte with the Dart models.

- [x] `POST /trips/{id}/end` — end trip
  - **Headers:** `Authorization: Bearer <accessToken>`, `Idempotency-Key: <uuid>` ✱
  - **Request:** `{ latitude: decimal ✱, longitude: decimal ✱, endedAt: DateTimeOffset ✱ }`
  - **Response 200:** Updated `TripDetailDto` with `status: "Completed"`
  - **Errors:**
    - `403 FORBIDDEN` → "You are not the assigned driver for this trip"
    - `409 CONFLICT` → "Trip is not currently in progress" (already ended or not started)
  - **Side effects:** Stop foreground location service · Stop heartbeat timer · Flush any buffered GPS points · Disconnect from SignalR group · Navigate → schedule screen · Toast "Trip completed" — *"flush buffered GPS points" is a no-op today: the SQLite offline buffer is Phase 8's deliverable, nothing to flush yet.*

- [x] `POST /trips/{id}/heartbeat` — liveness ping every 60 s while trip is active
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** None (empty body)
  - **Response:** `204 No Content`
  - **Use:** Send automatically every 60 seconds from a background timer while the trip is InProgress. If the heartbeat stops, the backend marks the trip as Stale after 10 minutes and auto-closes it after 30 minutes.
  - **Errors:**
    - `404 NOT_FOUND` → Trip not found (may have been force-ended by admin). Stop heartbeat timer, navigate to schedule.
  - **Side effects:** None visible to the user — this is a background keep-alive. Timer lives in the Riverpod notifier (not the screen's State), so it keeps running if the driver navigates to Passengers/Report Issue and back — it only stops on End Trip, a 404, or TripAutoClosed.

### Screen: Trip Start

- [x] Large amber "Start Trip" button (center, with ripple animation) — ripple is the default `InkWell` splash, not a custom animation
- [x] Trip info card above: route, bus, schedule time
- [x] Countdown timer if departure is in future (calculated from `scheduledStart`)
- [x] On start → call `POST /trips/{id}/start` → navigate to Active Trip screen
- [x] Handle `TRIP_ALREADY_STARTED` → navigate to Active Trip directly
- [x] Handle `TRIP_NOT_SCHEDULED` → show error snackbar — shows the server's own `title` text rather than a hardcoded string; same for the generic end-trip `409 CONFLICT` case

### Screen: Active Trip

- [x] Top half: map with route line, my position (amber pulsing marker), upcoming stop markers with geofence circles
- [x] Bottom glass panel:
  - Current speed (large, JetBrains Mono) + "km/h" — from device GPS
  - Next stop name + ETA (from SignalR `EtaUpdated`; `GET /trips/{id}/eta` isn't called separately — that endpoint is still backend Phase 7 / not implemented per the Deferred Backend Items list below, so SignalR is the only working source right now)
  - Stop progress: dots showing passed (amber) / current (blue) / remaining (grey)
- [x] FAB bottom right: "⚠ Report Issue" (red, always visible) → Phase 9 incident screen — navigates to the existing Phase 9 placeholder route with `tripId`; the real incident-report screen is Phase 9's own deliverable
- [x] Bottom: "End Trip" button (requires hold-to-confirm 2 s) — new reusable `HoldToConfirmButton` widget
- [x] Background heartbeat: `POST /trips/{id}/heartbeat` every 60 s
- [x] "Passengers" button → navigate to attendance screen (Phase 7B) — now the real `AttendanceScreen`, see below

**Known gap, called out honestly:** "Start foreground location service" is implemented as a `Geolocator.getPositionStream` subscription for on-screen speed display only — not a true persistent Android foreground service, and nothing is buffered to SQLite or uploaded yet. That continuous-tracking/offline-buffer infrastructure is explicitly Phase 8's job ("Location Service" section below); Phase 7 only needed live GPS for the UI.

---

## Phase 7B — Driver: Attendance ✅

### API Calls

- [x] `GET /trips/{id}/attendance` — passenger list for the trip
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `[{ userId, userName, status }]` where `status` is one of `Unknown` (0), `Present` (1), `Absent` (2), `NotifiedAbsence` (3)
  - **Use:** Display the passenger list with current attendance status. `NotifiedAbsence` rows show a "notified" badge and cannot be changed to `Absent` (the backend prevents this). `Unknown` is the default — the driver marks each passenger.
  - **Errors:**
    - `403 FORBIDDEN` → "You are not the assigned driver for this trip"
    - `404 NOT_FOUND` → "Trip not found"
  - **Side effects:** None
  - **Note:** the backend's `GetTripAttendance` only checks `Role == Driver`, not trip ownership — any driver can *read* any trip's passenger list (the *write* path correctly enforces Hard Rule 5). Flagged for a backend fix, not blocking this phase.
  - **Verified live:** response shape and `PUT` round-trip confirmed against the running backend.

- [x] `PUT /trips/{id}/attendance` — mark attendance for passengers
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ records: [{ userId: int ✱, status: string ✱ }] }` — status values: `"Present"`, `"Absent"`, `"NotifiedAbsence"`
  - **Response:** `204 No Content`
  - **Use:** Send the updated attendance list. Only send rows that changed. The backend prevents overwriting `NotifiedAbsence` with `Absent` (admin pre-set from absence request approval).
  - **Errors:**
    - `400 BAD_REQUEST` → "Invalid user IDs or status values"
    - `403 FORBIDDEN` → "You are not the assigned driver and lack ScheduleTrips permission"
    - `404 NOT_FOUND` → "Trip not found"
  - **Side effects:** Toast "Attendance saved" · Update attendance list locally

### Screen: Attendance

- [x] List of passengers with name and attendance toggle
- [x] Each row: user name, three-state toggle → Present (green check) / Absent (red X) / Unknown (grey dash)
- [x] Rows with `NotifiedAbsence` status: show "Notified absence" badge (blue), toggle disabled
- [x] "Save" button at bottom → `PUT /trips/{id}/attendance` — disabled until something actually changed, sends only the diffed rows
- [x] Accessible from Active Trip screen via "Passengers" button

---

## Phase 8 — Driver: GPS Upload ✅

### API Calls

- [x] `POST /trips/{id}/locations` — batch upload GPS points
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ points: [{ clientPointId: string ✱, latitude: decimal ✱, longitude: decimal ✱, speed?: decimal, heading?: decimal, accuracyMeters?: decimal, batteryLevel?: byte, recordedAt: DateTimeOffset ✱ }] }`
  - **Field details:**
    - `clientPointId` — UUID v4 generated on the device. Used for deduplication — the server silently ignores duplicates.
    - `speed` — km/h from device GPS
    - `heading` — degrees 0–360 from device GPS
    - `accuracyMeters` — GPS accuracy. Points > 100 m are stored but excluded from geofence/ETA evaluation.
    - `batteryLevel` — 0–100 from device battery API *(batteryLevel omitted — battery_plus not in pubspec; API field is optional)*
    - `recordedAt` — device timestamp when the GPS point was captured
  - **Max batch size:** 500 points per request
  - **Response 202:** `{ accepted: int, duplicates: int, rejected: int, geofenceEvents: [{ stopId, event, at }] }`
  - **Use:** Log `accepted`/`duplicates`/`rejected` counts for debugging. Process `geofenceEvents`: `event == "Enter"` means the bus entered a stop's geofence — show a notification to passengers. Mark uploaded points as synced in SQLite.
  - **Errors:**
    - `403 FORBIDDEN` → "You are not the assigned driver for this trip"
    - `409 CONFLICT` → "Trip is not in progress" — trip has ended or was force-closed. Stop the location service.
  - **Rate limit:** 20 requests per minute per driver. On `429` → back off and retry.
  - **Side effects:** Mark SQLite rows as synced · Process geofence events

### Location Service

- [x] Start foreground location service when trip starts
- [x] Collect GPS point every 12 seconds (configurable via system settings)
- [x] Include: `latitude`, `longitude`, `speed`, `heading`, `accuracyMeters`, `recordedAt`, `clientPointId` (UUID v4)
- [x] Buffer points in SQLite when offline (`IsSynced = false`)
- [x] Upload in batches (max 500 points) when online
- [x] On upload success → mark points as synced in SQLite
- [x] Retry failed uploads with exponential backoff (1 s, 2 s, 4 s, 8 s, max 60 s)
- [x] Stop location service when trip ends

### Offline Handling

- [x] Create `trip_locations` SQLite table: `clientPointId TEXT PK`, `tripId INT`, `lat REAL`, `lng REAL`, `speed REAL`, `heading REAL`, `accuracy REAL`, `battery INT`, `recordedAt TEXT`, `isSynced INT DEFAULT 0`
- [x] Connectivity listener → trigger batch sync on reconnect (detected via upload failure/success cycle)
- [x] Show "Offline — buffering GPS" indicator in Active Trip screen (amber banner)

---

## Phase 9 — Driver: Report Incident ✅

### API Calls

- [x] `POST /trips/{tripId}/incidents` — report incident
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ incidentType: string ✱, severity: byte ✱, description?: string, latitude?: decimal, longitude?: decimal }`
  - **Field details:**
    - `incidentType` — one of `"Breakdown"`, `"Accident"`, `"Traffic"`, `"Other"`
    - `severity` — 1 (low) to 4 (critical) *(backend schema has 1–4; spec note of 5 is moot)*
    - `latitude` / `longitude` — auto-attached from current device GPS. If omitted, backend uses last known trip location.
    - `description` — free-text detail, optional
  - **Response 201:** `{ incidentId, tripId, driverId, driverName, incidentType, severity, description, latitude, longitude, reportedAt, isResolved: false, … }`
  - **Use:** Toast "Incident reported — admin notified". Navigate back to Active Trip screen.
  - **Errors:**
    - `403 FORBIDDEN` → "You are not the assigned driver of this trip"
    - `404 NOT_FOUND` → "Trip not found"
    - `409 CONFLICT` → "An identical open incident already exists on this trip"
    - `422 VALIDATION_ERROR` → Show field-level errors (e.g. "Incident type is required")
  - **Side effects:** Toast "Incident reported — admin notified" · Navigate back to Active Trip

### Screen

- [x] Incident type (4 large colored cards in 2×2 grid):
  - Breakdown (red) → `incidentType: "Breakdown"`
  - Accident (dark red) → `incidentType: "Accident"`
  - Heavy Traffic (orange) → `incidentType: "Traffic"`
  - Other (amber) → `incidentType: "Other"`
- [x] Severity selector: Low / Medium / High / Critical (colour changes green → amber → orange → red, with progress bar)
- [x] Description text field (optional, max 1000 chars)
- [x] "Location attached automatically" note (shows live lat/lng or fetching state)
- [x] Submit → `POST /trips/{tripId}/incidents` → toast "Incident reported — admin notified" → back to Active Trip
- [x] Handle when offline: amber banner "Internet connection required to report incidents" + submit disabled

---

## Phase 10 — Shared: Profile & Settings ✅

### API Calls

- [x] `GET /auth/me` — profile info
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Response 200:** `{ userId, fullName, employeeNumber, role, permissions[], defaultStopId, canSelectOwnRoute }`
  - **Use:** Display on Profile screen. Show role as a badge (Employee = blue, Driver = amber).
  - **Side effects:** None
  - **Note:** `AuthApi.me()` already existed from Phase 1 (used for boot-time profile refresh); `ProfileService.refreshProfile()` reuses it and pushes the result back into `authProvider` so the Profile screen always shows the latest server state.

- [x] `POST /auth/change-password` — change password
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Request:** `{ currentPassword: string ✱, newPassword: string ✱ }`
  - **Response:** `204 No Content`
  - **Use:** Show success message. All other sessions are logged out (server revokes all other refresh tokens).
  - **Errors:**
    - `401 UNAUTHORIZED` → "Not authenticated" — token expired during the form fill
    - `422 VALIDATION_ERROR` → "Current password is incorrect" or "New password must be at least 8 characters" (from `errors` object) — field-level messages are joined and shown inline below the form
  - **Side effects:** Toast "Password changed successfully" · Clear password fields

- [x] `PATCH /users/{id}/fcm-token` — update FCM token on token refresh
  - **Headers:** `Authorization: Bearer <accessToken>`
  - **Path:** `id` = current user's `userId` from auth store
  - **Request:** `{ fcmToken: string ✱ }`
  - **Response:** `204 No Content`
  - **Use:** Called automatically when Firebase generates a new device token (not user-initiated). The `id` in the path must match the authenticated user's ID.
  - **Errors:**
    - `403 FORBIDDEN` → "Cannot update another user's token" (should never happen if `id` is correct)
  - **Side effects:** None visible to user
  - **Note:** `NotificationService.listenForTokenRefresh()` / `.syncFcmToken()` already existed but were never called anywhere — dead code. Wired both into a shared `setupFcmForUser()` helper (`lib/utils/fcm_setup.dart`) called from both `LoginScreen` (fresh sign-in) and `SplashScreen` (restored session), so FCM push + token-refresh sync actually run now. Also wired `NotificationService.setupFcmListeners()`'s `onDeepLink` callback — previously built but never connected to the router — mapping `Trip`/`Request`/`Reminder`/`Incident` notification taps to the right tab/screen per the deep-link table in Phase 3.

### Screen: Profile

- [x] Name (`fullName`), employee number (`employeeNumber`), role badge (`role`)
- [x] Change password form (current password + new password fields, plus a confirm-new-password field for client-side match validation)
- [x] Logout button → `POST /auth/logout` → clear storage → navigate to login (confirm dialog before logging out)
- **Entry points:** Employee — "Profile & Settings" item in the existing person-icon popup menu (`/employee/profile`). Driver — the AppBar person icon on the Schedule screen, which previously had no `onPressed` handler at all (`/driver/profile`).

---

## Error Handling (Global)

| HTTP | Code | Action |
|---|---|---|
| `401` | `UNAUTHORIZED` | Silent refresh via `POST /auth/refresh`. If refresh fails → clear storage → navigate to login. |
| `403` | `FORBIDDEN` | "You don't have permission to do this" toast. |
| `404` | `NOT_FOUND` | "Not found" inline message on the current screen. |
| `409` | `DUPLICATE_REQUEST` | "You already have a pending request for this date" toast. |
| `409` | `ALREADY_RATED` | Dismiss the rating modal silently. |
| `409` | `TRIP_ALREADY_STARTED` | Navigate to Active Trip screen (treat as success). |
| `409` | `CONFLICT` (generic) | Show the `title` from the RFC 7807 error body as a toast. |
| `422` | `VALIDATION_ERROR` | Show field-level errors from `errors` object under the relevant form fields. |
| `429` | `RATE_LIMITED` | Parse `Retry-After` header → "Please wait X seconds before trying again." Show countdown. |
| `500` | — | "Something went wrong. Please try again." toast. Log error details for debugging. |
| — | No internet | Show persistent offline banner at top of screen. Queue write operations for retry. Show "Offline" indicator. |

**Error response shape (all errors):**
```json
{
  "type": "https://tools.ietf.org/html/rfc7807",
  "title": "One sentence summary",
  "status": 422,
  "code": "VALIDATION_ERROR",
  "errors": { "fieldName": ["Error message"] }
}
```
Use `code` for programmatic handling, `title` for user display, `errors` for field-level messages.

---

## SignalR Event Handlers (Employee)

| Event | Payload | Action |
|---|---|---|
| `LocationUpdated` | `{ tripId, latitude, longitude, speed, heading, recordedAt }` | Animate bus marker to new position on map |
| `EtaUpdated` | `{ tripId, stopId, etaMinutes, confidence, source }` | Update ETA number + confidence dot (green = historical, yellow = estimated) |
| `StopArrived` | `{ tripId, stopId, arrivedAt, delayMinutes }` | Update progress dots (mark stop as arrived) |
| `TripStarted` | `{ tripId, driverName, busPlate, routeName }` | Show bus marker, clear "no active trip" state |
| `TripEnded` | `{ tripId, actualEnd }` | Show "Trip completed" banner, offer rating |
| `TripStale` | `{ tripId, lastSeenAt }` | Show "Bus signal lost" amber warning banner |
| `TripAutoClosed` | `{ tripId, closedAt }` | Show "Trip ended automatically" banner |
| `TripReplaced` | `{ originalTripId, newTripId }` | Show "Bus replaced" banner, re-subscribe to new trip |

---

## SignalR Event Handlers (Driver)

| Event | Payload | Action |
|---|---|---|
| `StopArrived` | `{ tripId, stopId, arrivedAt, delayMinutes }` | Update stop progress on Active Trip screen |
| `EtaUpdated` | `{ tripId, stopId, etaMinutes, confidence, source }` | Update next-stop ETA display |
| `TripStale` | `{ tripId, lastSeenAt }` | Show warning — heartbeat may have failed. Trigger immediate heartbeat. |
| `TripAutoClosed` | `{ tripId, closedAt }` | Show "Trip was auto-closed due to signal loss". Stop location service. Navigate to schedule. |

---

## Bottom Navigation

**Employee:** Home (map) · Notifications (badge) · Requests · History
**Driver:** Schedule · Active Trip · Passengers · Profile

---

## Deferred Backend Items — What Frontend Must Trigger

The following backend features are **not yet built**. Each item describes what the backend needs, what the frontend must prepare, and what will work automatically once the backend delivers.

### 1. SignalR Hub (Backend Phase 6 — entirely unbuilt)

**What's missing:** The entire `/hubs/tracking` hub, including `SubscribeToTrip`, `UnsubscribeFromTrip`, and all server-to-client events (`LocationUpdated`, `EtaUpdated`, `StopArrived`, `TripStarted`, `TripEnded`, `TripStale`, `TripAutoClosed`, `TripReplaced`).

**What frontend must build now:**
- Implement the full SignalR client connection and event handler code as specified above — it will work as soon as the backend hub is deployed.
- **Implement a polling fallback:** While SignalR is unavailable, poll `GET /trips/{id}/location/latest` every 10–15 seconds for the Employee tracking screen. Use `GET /trips/active` every 30 seconds to detect trip start/end.
- Wrap SignalR logic in a service that gracefully degrades to polling when the hub connection fails.

**What happens automatically:** Once the backend deploys Phase 6, the SignalR connection will establish and all real-time events will flow without any frontend code changes.

---

### 2. GPS Broadcast via SignalR (Backend Phase 5 → 6)

**What's missing:** `POST /trips/{id}/locations` does NOT broadcast the newest point over SignalR yet. GPS points are ingested and stored, but no `LocationUpdated` event fires.

**What frontend must build now:**
- The driver's GPS upload (Phase 8) works — points are stored on the backend.
- Employee tracking must use polling `GET /trips/{id}/location/latest` as the live update mechanism.

**What happens automatically:** Once the backend wires the SignalR broadcast into the location ingestion pipeline, `LocationUpdated` events will fire to all trip subscribers. The employee app will receive real-time position updates.

---

### 3. Geofencing & ETA Engine (Backend Phase 7 — entirely unbuilt)

**What's missing:** `IGeofenceService`, `IEtaService`, `TripStopArrival` entity, `SegmentTravelStats` entity. The endpoints `GET /trips/{id}/eta`, `GET /trips/{id}/arrivals` do not exist yet.

**What frontend must build now:**
- Build the ETA display UI (Phase 2) with a loading/placeholder state: "ETA calculating…" or "—" when the endpoint returns 404.
- Build the stop arrival timeline UI (Phase 5) with empty state: "Arrival data not yet available."
- Wrap ETA and arrival API calls in try/catch that gracefully handles 404 until the endpoints exist.

**What happens automatically:** Once the backend delivers Phase 7, the ETA endpoint will return data and `StopArrived` / `EtaUpdated` SignalR events will fire. The frontend UI will populate automatically.

---

### 4. Geofence Arrival Notifications (Backend Phase 8 → 7)

**What's missing:** Push notification triggered when the bus enters a stop's geofence ("Your bus is approaching your stop"). The notification trigger depends on `IGeofenceService` which is not yet built.

**What frontend must build now:**
- Nothing specific — the notification handler in Phase 3 already handles all notification types including `Arrival`.
- FCM push handling and in-app notification display should already work for other types.

**What happens automatically:** Once geofencing is built and connected to the notification service, `Arrival` type notifications will appear in the employee's notification list and as push notifications.

---

### 5. Request Approval/Rejection Notifications (Backend Phase 8 → 9)

**What's missing:** Push notification when an admin approves or rejects an employee's request. The trigger is deferred pending integration.

**What frontend must build now:**
- The notification type `Approval` is already handled in Phase 3.
- As a **workaround**, employees should pull-to-refresh on the My Requests screen (`GET /requests/my`) to check for status changes.

**What happens automatically:** Once the backend wires the notification trigger into the approval/rejection flow, employees will receive push notifications and in-app notifications of type `Approval` with the decision.

---

### 6. Trip Replacement Stop Filtering (Backend Phase 4 → 7)

**What's missing:** When a trip is replaced via `POST /trips/{id}/replace`, the replacement trip should carry over only not-yet-served stops. Currently, all route stops are carried over because `TripStopArrivals` (which tracks which stops were already served) does not exist yet.

**What frontend must build now:**
- Nothing — this is backend-only logic. The driver and employee apps consume the replacement trip as-is.

**What happens automatically:** Once `TripStopArrivals` exist, replacement trips will only include stops the original bus hadn't reached yet.

---

### 7. Segment Statistics (Backend Phase 13 → 7)

**What's missing:** `SegmentStatsAggregationJob` cannot compute per-segment durations because `TripStopArrivals` don't exist yet. The `SegmentTravelStats` table will remain empty, so the ETA engine will always fall back to OSRM routing estimates (never historical data).

**What frontend must build now:**
- Nothing — the ETA display already handles both `source: "historical"` and `source: "routing"`. The confidence indicator will show yellow (estimated) until historical data accumulates.

**What happens automatically:** Once segment statistics are computed, the ETA engine will prefer historical averages, the confidence indicator will turn green, and ETA accuracy will improve over time.

---

### 8. Driver Deletion Block (Backend Phase 2 — unchecked)

**What's missing:** `DELETE /users/{id}` does not yet return 409 when the user is a driver on an in-progress trip. The driver could theoretically be deleted mid-trip.

**What frontend must build now:**
- Nothing — this is an admin-only action (Dashboard, not Mobile).

**What happens automatically:** Once the backend adds the check, attempting to delete a driver with an active trip will return 409 with an appropriate message.
