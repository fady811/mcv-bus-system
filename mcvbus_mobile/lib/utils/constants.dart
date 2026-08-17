/// Application-wide constants.
/// Import from here — never hard-code values in other files.
library;

class AppConstants {
  AppConstants._();

  // ── Server ──────────────────────────────────────────────────────────────

  /// Host used to reach the backend. Resolution order:
  ///   1. `--dart-define=API_HOST=<ip>` — explicit override, e.g.
  ///      `flutter run --dart-define=API_HOST=10.0.2.2` for the Android emulator.
  ///   2. Web / Windows desktop      : localhost (direct connection to host)
  ///   3. Physical Android device    : localhost, tunnelled to the host over
  ///      USB via `adb reverse tcp:5297 tcp:5297` (must be re-run after every
  ///      reconnect). Required because the office Wi-Fi isolates clients from
  ///      each other, so a plain LAN IP (e.g. 192.168.1.x) is not reachable.
  static const String _apiHost = String.fromEnvironment('API_HOST');

  static String get _host {
    if (_apiHost.isNotEmpty) return _apiHost;
    return 'localhost';
  }

  /// API base URL — see [_host] for how the target is resolved.
  static String get baseUrl => 'http://$_host:5297/api/v1';

  /// SignalR hub URL — must use the `ws://` scheme, not `http://`.
  /// [SignalRService] connects with `WebSocketChannel.connect(uri)`, which
  /// performs a raw WebSocket handshake; an `http://` URI is not a valid
  /// WebSocket URI and the connection never upgrades.
  static String get hubUrl => 'ws://$_host:5297/hubs/tracking';

  // ── Token storage keys ───────────────────────────────────────────────────

  /// Key used by flutter_secure_storage to persist the refresh token.
  static const String refreshTokenKey = 'mcvbus_rt';

  /// Key used by flutter_secure_storage to persist the stored user JSON.
  static const String userKey = 'mcvbus_user';

  // ── Network ──────────────────────────────────────────────────────────────

  /// Connect + receive timeout for Dio requests (seconds).
  static const int connectTimeoutSeconds = 15;
  static const int receiveTimeoutSeconds = 30;

  // ── Location ─────────────────────────────────────────────────────────────

  /// How often the driver app sends GPS points (seconds).
  static const int locationIntervalSeconds = 12;

  /// Maximum GPS point batch size uploaded in one request.
  static const int maxBatchSize = 500;

  /// Points with accuracy worse than this are stored but excluded from
  /// geofence and ETA evaluation (mirrors backend Hard Rule #11).
  static const double maxAccuracyMeters = 100.0;

  // ── Geofence ─────────────────────────────────────────────────────────────

  /// Hysteresis factor: exit radius = enter radius × this value.
  /// Prevents repeated enter/leave events when the bus idles on the boundary.
  static const double geofenceExitFactor = 1.2;

  // ── Misc ─────────────────────────────────────────────────────────────────

  /// Splash screen display duration before auto-navigating.
  static const Duration splashDuration = Duration(milliseconds: 1500);

  /// Access token lifetime mirror — used for proactive refresh scheduling.
  static const Duration accessTokenTtl = Duration(minutes: 5);
}
