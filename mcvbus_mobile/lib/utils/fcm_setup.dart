/// Shared FCM wiring — called from both [SplashScreen] (session restore)
/// and [LoginScreen] (fresh sign-in) so a relaunched app and a brand-new
/// login get identical push-notification setup.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/user.dart';
import '../router/app_router.dart';
import '../store/notification_provider.dart';
import '../store/ui_provider.dart';
import '../utils/enums.dart';

/// Registers FCM foreground/tap listeners, starts listening for token
/// refresh, and pushes the current device token to the backend.
void setupFcmForUser(WidgetRef ref, UserProfile user) {
  final service = ref.read(notificationServiceProvider);

  service.setupFcmListeners(
    onForegroundMessage: () {
      // A push arrived while the app was open — nothing announces this on
      // its own (no OS banner while foregrounded), so the badge count and
      // list have to be pulled ourselves or the driver/employee has no way
      // to know a new one landed until they happen to reopen the tab.
      // `.notifier` (not `.read`) is safe here: this fires from an
      // app-lifetime FCM stream subscription, not mid-build.
      ref.read(notificationProvider.notifier).loadAll();
    },
    onDeepLink: (type, entityId) => _handleDeepLink(ref, user: user, type: type, entityId: entityId),
  );
  service.listenForTokenRefresh(user.userId);
  service.syncFcmToken(user.userId);

  // Cold start via notification tap (app was fully terminated) — this is a
  // one-shot check, separate from the onMessageOpenedApp stream above,
  // which only covers background-not-terminated taps.
  service.handleInitialMessage(
    onDeepLink: (type, entityId) => _handleDeepLink(ref, user: user, type: type, entityId: entityId),
  );
}

/// Deep-link map. Only three values ever arrive here — the backend's FCM
/// `data` payload carries `relatedEntityType`, and the only entity types any
/// service ever sets are "Trip" (start/end/cancel/replace + delay alerts),
/// "Request" (approval/rejection), and "Incident" (severity ≥3, Admin-only
/// recipients today — so this case realistically never fires on mobile, but
/// is wired defensively in case that changes). Broadcasts carry no entity
/// type at all, so they fall through to `default` and just land on home —
/// there's nothing more specific to deep-link to.
///   "Trip"     → Employee: History tab (covers the "Trip cancelled/started/
///                replaced" Reminder-type pushes) · Driver: Schedule
///   "Request"  → Employee: Requests tab
///   "Incident" → Driver: Schedule
void _handleDeepLink(WidgetRef ref, {required UserProfile user, required String type, int? entityId}) {
  final router = ref.read(appRouterProvider);

  switch (type) {
    case 'Request':
      if (user.role == UserRole.employee) {
        ref.read(employeeTabIndexProvider.notifier).state = 2;
        router.go('/employee');
      }
    case 'Trip':
      if (user.role == UserRole.employee) {
        ref.read(employeeTabIndexProvider.notifier).state = 3;
        router.go('/employee');
      } else if (user.role == UserRole.driver) {
        router.go('/driver');
      }
    case 'Incident':
      if (user.role == UserRole.driver) router.go('/driver');
    default:
      router.go(user.role == UserRole.driver ? '/driver' : '/employee');
  }
}
