# SignalR Event Payloads

Hub endpoint: `wss://<host>/hubs/tracking`

Authentication: pass the access token as a query parameter:
`?access_token=<JWT>`

All payloads are JSON (camelCase).

---

## Client → Server (invoke)

### `SubscribeToTrip(tripId: int)`
Adds the calling connection to group `trip-{tripId}`.
The client receives all server events for that trip.

### `UnsubscribeFromTrip(tripId: int)`
Removes the calling connection from group `trip-{tripId}`.

### `SubscribeToAllActiveTrips()`
Admin/dashboard only. Adds the connection to the `active-trips` group.
The client receives position updates from every currently active trip.

---

## Server → Client

### `LocationUpdate`
Fired on every accepted batch from the driver's device.
Sent to group `trip-{tripId}` and `active-trips`.

```json
{
  "tripId": 42,
  "latitude": 30.1234,
  "longitude": 31.5678,
  "speed": 45.2,
  "bearing": 273.0,
  "recordedAt": "2026-08-04T07:12:33+03:00"
}
```

### `TripStarted`
Fired when a driver calls `POST /trips/{id}/start`.
Sent to group `trip-{tripId}` and `active-trips`.

```json
{
  "tripId": 42,
  "routeId": 7,
  "driverId": 15,
  "actualStart": "2026-08-04T07:05:00+03:00"
}
```

### `TripEnded`
Fired when a driver calls `POST /trips/{id}/end`.
Sent to group `trip-{tripId}` and `active-trips`.

```json
{
  "tripId": 42,
  "actualEnd": "2026-08-04T08:30:00+03:00",
  "status": "Completed"
}
```

### `TripStale`
Fired by the `StaleTripMonitorJob` when heartbeat is missing for `StaleTripMinutes`.
Sent to group `active-trips` (admin dashboard).

```json
{
  "tripId": 42,
  "driverId": 15,
  "lastLocationAt": "2026-08-04T07:50:00+03:00",
  "staleSince": "2026-08-04T07:50:00+03:00"
}
```

### `TripAutoClosed`
Fired by the `StaleTripMonitorJob` when the trip is force-ended after `AbandonTripMinutes`.
Sent to group `trip-{tripId}` and `active-trips`.

```json
{
  "tripId": 42,
  "closedAt": "2026-08-04T09:00:00+03:00",
  "reason": "NoHeartbeat"
}
```

### `StopArrived`
Fired when the geofence enter-event fires for a route stop.
Sent to group `trip-{tripId}`.

```json
{
  "tripId": 42,
  "stopId": 3,
  "stopName": "Nasr City Square",
  "stopOrder": 2,
  "arrivedAt": "2026-08-04T07:18:00+03:00",
  "delayMinutes": 3
}
```

### `EtaUpdated`
Fired when a new ETA is computed after a `StopArrived` or position update.
Sent to group `trip-{tripId}`.

```json
{
  "tripId": 42,
  "nextStopId": 4,
  "nextStopName": "MCV Main Gate",
  "etaMinutes": 18,
  "confidence": "historical"
}
```

### `NotificationReceived`
Fired when a push notification is created for a specific user.
Sent to the user's personal group `user-{userId}`.

```json
{
  "notificationId": 501,
  "type": "Delay",
  "title": "Trip delayed",
  "body": "Your bus is running 15 minutes late.",
  "relatedEntityType": "Trip",
  "relatedEntityId": 42,
  "createdAt": "2026-08-04T07:20:00+03:00"
}
```

---

## Notes

- `confidence` values on `EtaUpdated`: `"historical"` (segment stats model), `"linear"` (distance-based fallback), `"none"` (insufficient data).
- The `TripStale` and `TripAutoClosed` events require Phase 6 (TrackingHub) + Phase 13 (StaleTripMonitorJob) to be complete.
- `StopArrived` and `EtaUpdated` require Phase 7 (geofencing) to be complete.
- Employee devices subscribe to their assigned trip only. Employee location is never transmitted (Hard Rule 10).
