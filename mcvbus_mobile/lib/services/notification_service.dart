/// NotificationService — wraps NotificationsApi and manages FCM listeners.
///
/// FCM setup is skipped on web (Firebase is not initialised there).
/// All listeners are no-ops until `flutterfire configure` has been run
/// and a real google-services.json is in place.
library;

import 'package:flutter/foundation.dart' show kIsWeb, debugPrint;
import 'package:firebase_messaging/firebase_messaging.dart';
import '../api/notifications_api.dart';
import '../models/notification.dart';

class NotificationService {
  final NotificationsApi _api;

  NotificationService(this._api);

  // ── Data methods ──────────────────────────────────────────────────────

  Future<PagedResult<NotificationDto>> loadNotifications({
    bool? isRead,
    int   page     = 1,
    int   pageSize = 25,
  }) =>
      _api.getList(isRead: isRead, page: page, pageSize: pageSize);

  Future<int> getUnreadCount() => _api.getUnreadCount();

  Future<void> markRead(int id) => _api.markRead(id);

  Future<void> markAllRead() => _api.markAllRead();

  // ── FCM ───────────────────────────────────────────────────────────────

  /// Register FCM listeners.
  /// [onDeepLink] receives (relatedEntityType, relatedEntityId) when the user
  /// taps a notification from the background — used by the router to navigate.
  ///
  /// Call once after login, guard with the auth check in the caller.
  void setupFcmListeners({
    required void Function(String type, int? entityId) onDeepLink,
    required void Function() onForegroundMessage,
  }) {
    if (kIsWeb) return;

    // Foreground — app is open: refresh badge / list, don't auto-navigate.
    FirebaseMessaging.onMessage.listen((RemoteMessage message) {
      debugPrint('[FCM] foreground message: ${message.notification?.title}');
      onForegroundMessage();
    });

    // Tap from background state (app was still alive, just not foregrounded).
    FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
      final type  = message.data['relatedEntityType'] as String?;
      final idStr = message.data['relatedEntityId']   as String?;
      debugPrint('[FCM] opened app via notification: type=$type id=$idStr');
      onDeepLink(type ?? '', int.tryParse(idStr ?? ''));
    });
  }

  /// Tap from a fully terminated state — the app process didn't exist yet
  /// when the tap happened, so `onMessageOpenedApp` never fires for it (that
  /// stream listener above is only registered after this launch completes).
  /// FCM instead hands the tapped message back once via `getInitialMessage`;
  /// call this once during boot (after [setupFcmListeners]) and route the
  /// same way as a live deep-link tap.
  Future<void> handleInitialMessage({
    required void Function(String type, int? entityId) onDeepLink,
  }) async {
    if (kIsWeb) return;
    try {
      final message = await FirebaseMessaging.instance.getInitialMessage();
      if (message == null) return;
      final type  = message.data['relatedEntityType'] as String?;
      final idStr = message.data['relatedEntityId']   as String?;
      debugPrint('[FCM] launched from terminated state via notification: type=$type id=$idStr');
      onDeepLink(type ?? '', int.tryParse(idStr ?? ''));
    } catch (e) {
      debugPrint('[FCM] getInitialMessage failed: $e');
    }
  }

  /// Refresh the FCM token and push it to the backend for this user.
  /// Called on first login and from FirebaseMessaging.onTokenRefresh.
  Future<void> syncFcmToken(int userId) async {
    if (kIsWeb) return;
    try {
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null) {
        await _api.updateFcmToken(userId, token);
        debugPrint('[FCM] token synced for user $userId');
      }
    } catch (e) {
      // Placeholder config — FCM unavailable until flutterfire configure runs.
      debugPrint('[FCM] token sync skipped: $e');
    }
  }

  /// Register the onTokenRefresh callback so new tokens are pushed automatically.
  void listenForTokenRefresh(int userId) {
    if (kIsWeb) return;
    FirebaseMessaging.instance.onTokenRefresh.listen((_) {
      syncFcmToken(userId);
    });
  }
}
