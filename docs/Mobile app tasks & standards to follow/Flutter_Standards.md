# Flutter Mobile App — Standards & Best Practices
## MCV Smart Bus System

---

## 1. Folder & File Naming

```
lib/
├── api/                   # HTTP calls only
│   ├── auth_api.dart
│   ├── trips_api.dart
│   ├── requests_api.dart
│   ├── notifications_api.dart
│   └── client.dart        # Dio instance + interceptors
├── models/                # Data classes (freezed or manual)
│   ├── user.dart
│   ├── trip.dart
│   ├── request.dart
│   └── ...
├── screens/               # One file per screen
│   ├── auth/
│   │   ├── login_screen.dart
│   │   └── splash_screen.dart
│   ├── employee/
│   │   ├── track_screen.dart
│   │   ├── notifications_screen.dart
│   │   ├── requests_screen.dart
│   │   └── history_screen.dart
│   └── driver/
│       ├── schedule_screen.dart
│       ├── active_trip_screen.dart
│       ├── trip_start_screen.dart
│       └── report_incident_screen.dart
├── widgets/               # Reusable UI components
│   ├── glass_card.dart
│   ├── status_chip.dart
│   ├── pulse_ring.dart
│   └── ...
├── services/              # Business logic (not UI, not HTTP)
│   ├── auth_service.dart
│   ├── location_service.dart
│   ├── signalr_service.dart
│   └── notification_service.dart
├── store/                 # State (Riverpod providers or Provider)
│   ├── auth_provider.dart
│   ├── trip_provider.dart
│   └── ui_provider.dart
├── db/                    # SQLite local database
│   └── location_db.dart
├── router/
│   └── app_router.dart
└── utils/
    ├── constants.dart
    ├── enums.dart
    └── extensions.dart
```

### Rules
- **snake_case** for all file names: `track_screen.dart` ✅ `TrackScreen.dart` ❌
- **snake_case** for folder names: `active_trip/` ✅ `ActiveTrip/` ❌
- One class per file (exceptions: small data classes + their copyWith)
- Screen files end with `_screen.dart`
- Widget files end with `_widget.dart` or descriptive name (`glass_card.dart`)
- Service files end with `_service.dart`
- Provider files end with `_provider.dart`

---

## 2. Class & Variable Naming

### Classes
```dart
// ✅ PascalCase for all classes
class TrackScreen extends StatefulWidget {}
class TripService {}
class LocationPoint {}

// ❌ Wrong
class track_screen {}
class tripService {}
```

### Variables & Functions
```dart
// ✅ camelCase for variables and functions
final accessToken = '';
int tripId = 0;
void startTrip() {}
Future<Trip> fetchActiveTrip() async {}

// ❌ Wrong
final AccessToken = '';
void StartTrip() {}
void start_trip() {}
```

### Constants
```dart
// ✅ camelCase in a constants class
class AppConstants {
  static const String baseUrl = 'http://localhost:5297/api/v1';
  static const String hubUrl = 'http://localhost:5297/hubs/tracking';
  static const int locationIntervalSeconds = 12;
  static const int maxBatchSize = 500;
}

// ❌ Wrong
const BASE_URL = '';   // SCREAMING_SNAKE_CASE is for compile-time constants in other languages
```

### Enums
```dart
// ✅ PascalCase enum, camelCase values
enum TripStatus {
  scheduled,
  inProgress,
  completed,
  cancelled,
  stale,
}

enum RequestType {
  routeChange,
  absence,
  lateArrival,
  temporaryStopChange,
}

enum IncidentSeverity { low, medium, high, critical }
```

### Booleans
```dart
// ✅ Prefix with is/has/can/should
bool isLoading = false;
bool hasActiveTrip = false;
bool canSubmitRequest = true;
bool isOnline = true;

// ❌ Wrong
bool loading = false;
bool activeTrip = false;
```

---

## 3. Code Structure

### Screen Structure (StatefulWidget)
```dart
class TrackScreen extends StatefulWidget {
  const TrackScreen({super.key});

  @override
  State<TrackScreen> createState() => _TrackScreenState();
}

class _TrackScreenState extends State<TrackScreen> {
  // 1. State variables
  Trip? _activeTrip;
  LatLng? _busPosition;
  bool _isLoading = true;

  // 2. Lifecycle methods
  @override
  void initState() {
    super.initState();
    _loadActiveTrip();
  }

  @override
  void dispose() {
    _signalRService.unsubscribeFromTrip(_activeTrip?.id);
    super.dispose();
  }

  // 3. Data methods (prefixed with _)
  Future<void> _loadActiveTrip() async { ... }
  void _onLocationUpdated(LocationUpdate update) { ... }

  // 4. Build last
  @override
  Widget build(BuildContext context) {
    return Scaffold( ... );
  }
}
```

### Service Structure
```dart
class TripService {
  final TripsApi _api;         // injected dependency
  final LocationDb _db;

  const TripService(this._api, this._db);

  // Public methods: no underscore, descriptive names
  Future<Trip?> getActiveTrip() async { ... }
  Future<void> startTrip(int tripId, StartTripRequest req) async { ... }
  Future<void> uploadLocationBatch(int tripId, List<LocationPoint> points) async { ... }
}
```

### API Layer (thin — no business logic)
```dart
class TripsApi {
  final Dio _dio;

  const TripsApi(this._dio);

  Future<Trip?> getActiveTrip() async {
    final response = await _dio.get('/trips/active');
    if (response.statusCode == 204) return null;
    return Trip.fromJson(response.data);
  }

  Future<StartTripResponse> startTrip(int id, StartTripRequest body) async {
    final response = await _dio.post(
      '/trips/$id/start',
      data: body.toJson(),
      options: Options(headers: {'Idempotency-Key': const Uuid().v4()}),
    );
    return StartTripResponse.fromJson(response.data);
  }
}
```

---

## 4. Comments & Documentation

### When to comment
```dart
// ✅ Comment WHY, not WHAT
// Hysteresis: exit at 1.2× radius to prevent repeated enter/leave events
// when the bus is idling on the geofence boundary
final exitRadius = stop.geofenceRadius * 1.2;

// ✅ Comment non-obvious business rules
// Backend accepts points up to 24h old for offline sync
// Points older than that are rejected with a count in the response
final cutoff = DateTime.now().subtract(const Duration(hours: 24));

// ❌ Don't comment the obvious
// Increment counter
counter++;
```

### Public API documentation
```dart
/// Uploads buffered GPS points to the backend.
///
/// Always sends a batch even for a single point — online and offline
/// paths use identical code. Points are deduplicated server-side via
/// [clientPointId], so retries are safe.
///
/// Returns the number of [accepted], [duplicates], and [rejected] points.
Future<BatchUploadResult> uploadLocationBatch(
  int tripId,
  List<LocationPoint> points,
) async { ... }
```

### TODOs
```dart
// TODO(fady): wire geofence events once IGeofenceService is implemented — Phase 7
// FIXME: handle the edge case where GPS accuracy > 100m mid-trip
```

---

## 5. Error Handling

```dart
// ✅ Handle API errors at the service layer, expose typed results to UI
sealed class Result<T> {
  const Result();
}
class Success<T> extends Result<T> {
  final T data;
  const Success(this.data);
}
class Failure<T> extends Result<T> {
  final String code;       // matches ErrorCodes from backend
  final String message;
  const Failure(this.code, this.message);
}

// In service
Future<Result<Trip>> startTrip(int id) async {
  try {
    final trip = await _api.startTrip(id, ...);
    return Success(trip);
  } on DioException catch (e) {
    final code = e.response?.data['code'] ?? 'UNKNOWN';
    final message = e.response?.data['title'] ?? 'Something went wrong';
    return Failure(code, message);
  }
}

// In screen
final result = await _tripService.startTrip(tripId);
switch (result) {
  case Success(:final data):
    _navigateToActiveTrip(data);
  case Failure(:final code, :final message):
    if (code == 'TRIP_ALREADY_STARTED') {
      _navigateToActiveTrip(null); // already started, just navigate
    } else {
      _showError(message);
    }
}
```

```dart
// ✅ Never swallow exceptions silently
try {
  await _uploadBatch();
} catch (e, stack) {
  debugPrint('Upload failed: $e\n$stack');
  // save to retry later
}

// ❌ Never do this
try {
  await _uploadBatch();
} catch (_) {}
```

---

## 6. State Management Rules

```dart
// ✅ Keep UI state local (StatefulWidget or local Riverpod provider)
// ✅ Keep shared/global state in providers
// ✅ Never put network calls directly in build()

// ❌ Wrong — network call in build
@override
Widget build(BuildContext context) {
  final trip = TripsApi().getActiveTrip(); // BAD
  return ...;
}

// ✅ Correct — in initState or via provider
@override
void initState() {
  super.initState();
  _tripService.getActiveTrip().then((trip) {
    setState(() => _activeTrip = trip);
  });
}
```

---

## 7. Async Rules

```dart
// ✅ Always await async calls
await _uploadBatch();

// ✅ Use async/await, not .then() chains
final trip = await _api.getTrip(id);

// ❌ Avoid fire-and-forget without handling errors
_api.uploadBatch(points); // no await — errors silently lost

// ✅ For fire-and-forget, handle errors explicitly
unawaited(_api.sendHeartbeat(tripId).catchError((e) {
  debugPrint('Heartbeat failed: $e');
}));

// ✅ Cancel async operations on dispose
late final CancelToken _cancelToken;

@override
void initState() {
  super.initState();
  _cancelToken = CancelToken();
  _api.getTrip(id, cancelToken: _cancelToken);
}

@override
void dispose() {
  _cancelToken.cancel();
  super.dispose();
}
```

---

## 8. SQLite (Offline Buffer)

```dart
// Table: trip_locations
// Used to buffer GPS points when offline

// ✅ Always use parameterized queries — never string interpolation
await db.rawInsert(
  'INSERT INTO trip_locations VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  [clientPointId, tripId, lat, lng, speed, heading, accuracy, battery, recordedAt, 0],
);

// ❌ Never do this — SQL injection risk
await db.rawInsert(
  'INSERT INTO trip_locations VALUES ($clientPointId, ...)',
);
```

---

## 9. SignalR Rules

```dart
// ✅ Always check connection state before invoking
if (_connection.state == HubConnectionState.connected) {
  await _connection.invoke('SubscribeToTrip', args: [tripId]);
}

// ✅ Re-subscribe after reconnect
_connection.onreconnected((_) async {
  await _connection.invoke('SubscribeToAdminFeed');
  // Fill gap from SignalR downtime
  final latest = await _api.getLatestLocation(tripId);
  _onLocationUpdated(latest);
});

// ✅ Unsubscribe on dispose
@override
void dispose() {
  _signalRService.unsubscribeFromTrip(tripId);
  super.dispose();
}
```

---

## 10. Do & Don't

| ✅ Do | ❌ Don't |
|---|---|
| `const` constructors wherever possible | Use `new` keyword |
| `super.key` in widget constructors | Ignore lint warnings |
| Early return instead of deep nesting | Put business logic in `build()` |
| One responsibility per class | 500-line screen files |
| Named parameters for 3+ args | Positional-only for complex DTOs |
| `debugPrint` for debug logs | `print` in production code |
| Handle every error code from the API | Catch only `Exception` and ignore |
| Dispose controllers, subscriptions, timers | Leave them open → memory leaks |
| `const` for static widgets | Rebuild unnecessarily |
