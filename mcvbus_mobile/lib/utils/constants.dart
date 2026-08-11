/// Application-wide constants.
/// Import from here — never hard-code values in other files.
library;

import 'package:flutter/foundation.dart' show kIsWeb;

class AppConstants {
  AppConstants._();

  // ── Server ──────────────────────────────────────────────────────────────

  /// API base URL — switches automatically between platforms:
  ///   Web / Windows desktop : localhost (direct connection to host)
  ///   Android emulator      : 10.0.2.2 (loopback to host)
  ///   Physical device       : change to your LAN IP (e.g. 192.168.1.x)
  static String get baseUrl => kIsWeb
      ? 'http://localhost:5297/api/v1'
      : 'http://10.0.2.2:5297/api/v1';

  static String get hubUrl => kIsWeb
      ? 'http://localhost:5297/hubs/tracking'
      : 'http://10.0.2.2:5297/hubs/tracking';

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
