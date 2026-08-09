# mcvbus_mobile

Flutter mobile app for the MCV Smart Employee Bus Management System.

**Users:** Employee (passenger) · Driver

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Flutter (Dart) |
| HTTP | Dio |
| State | Provider / Riverpod |
| Navigation | go_router |
| Maps | flutter_map + OSM dark tiles |
| Real-time | signalr_netcoreapp3_flutter |
| Storage | flutter_secure_storage + sqflite |
| Push | firebase_messaging + flutter_local_notifications |
| Location | geolocator |

## Setup

```bash
flutter pub get
flutter run
```

## Project Structure

```
lib/
  api/          # Dio client, interceptors, endpoint functions
  models/       # Response DTOs
  screens/      # UI screens (employee/ and driver/ sub-folders)
  widgets/      # Reusable UI components
  services/     # Location service, SignalR, FCM
  store/        # State management (auth, UI)
```

## Environment

Copy `lib/env.dart.example` to `lib/env.dart` and fill in:
- `baseUrl` — backend API base URL
- `hubUrl` — SignalR hub URL

Firebase config files (`google-services.json` / `GoogleService-Info.plist`) are excluded from version control — add them from the Firebase console.

## Reference

- [API Documentation](../docs/API_Doc.md)
- [Implementation Tasks](../docs/Mobile%20app%20tasks%20%26%20standards%20to%20follow/Mobile_App_Tasks.md)
- [Flutter Standards](../docs/Mobile%20app%20tasks%20%26%20standards%20to%20follow/Flutter_Standards.md)
