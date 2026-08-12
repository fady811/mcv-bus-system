/// AppRouter — go_router configuration.
///
/// Route tree:
///   /splash            → SplashScreen (boot guard)
///   /login             → LoginScreen
///   /employee          → EmployeeHomeScreen  (role guard: Employee)
///   /employee/notifications → NotificationsScreen
///   /employee/requests      → RequestsScreen
///   /employee/history       → HistoryScreen
///   /driver            → DriverHomeScreen    (role guard: Driver)
///   /driver/active-trip     → ActiveTripScreen
///   /driver/trip-start      → TripStartScreen
///   /driver/incidents/new   → ReportIncidentScreen (Phase 9 — placeholder)
///   /driver/attendance      → AttendanceScreen
///
/// The splash screen handles the boot token-refresh check and then
/// redirects to either /login (no session) or the appropriate home
/// screen based on [user.role].
library;

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../store/auth_provider.dart';
import '../screens/auth/splash_screen.dart';
import '../screens/auth/login_screen.dart';
import '../screens/employee/employee_home_screen.dart';
import '../screens/driver/driver_home_screen.dart';
import '../screens/driver/trip_start_screen.dart';
import '../screens/driver/active_trip_screen.dart';
import '../screens/driver/attendance_screen.dart';
import '../utils/enums.dart';

// ── Route names ───────────────────────────────────────────────────────────

class AppRoutes {
  AppRoutes._();

  static const splash               = '/splash';
  static const login                = '/login';
  static const employeeHome         = '/employee';
  static const employeeNotifications = '/employee/notifications';
  static const employeeRequests     = '/employee/requests';
  static const employeeHistory      = '/employee/history';
  static const driverHome           = '/driver';
  static const driverActiveTrip     = '/driver/active-trip';
  static const driverTripStart      = '/driver/trip-start';
  static const driverReportIncident = '/driver/incidents/new';
}

// ── Router refresh notifier ───────────────────────────────────────────────

/// Signals [GoRouter] to re-evaluate its [redirect] without destroying and
/// recreating the router instance. Used so an auth-state change triggers a
/// redirect check rather than a full router rebuild.
class _RouterRefreshNotifier extends ChangeNotifier {
  void refresh() => notifyListeners();
}

// ── Router provider ───────────────────────────────────────────────────────

final appRouterProvider = Provider<GoRouter>((ref) {
  final refreshNotifier = _RouterRefreshNotifier();

  // Listen (not watch) so auth changes trigger a redirect re-evaluation
  // on the existing router rather than recreating the whole provider.
  ref.listen<AuthState>(authProvider, (_, __) {
    refreshNotifier.refresh();
  });

  return GoRouter(
    initialLocation: AppRoutes.splash,
    refreshListenable: refreshNotifier,
    debugLogDiagnostics: true,

    redirect: (BuildContext context, GoRouterState state) {
      final auth            = ref.read(authProvider);
      final isAuthenticated = auth.isAuthenticated;
      final goingToLogin    = state.matchedLocation == AppRoutes.login;
      final goingToSplash   = state.matchedLocation == AppRoutes.splash;

      // Always allow splash — it handles the boot flow
      if (goingToSplash) return null;

      // Not authenticated → go to login
      if (!isAuthenticated && !goingToLogin) return AppRoutes.login;

      // Authenticated → redirect away from login
      if (isAuthenticated && goingToLogin) {
        return _homeForRole(auth.user?.role);
      }

      return null; // no redirect needed
    },

    routes: [
      GoRoute(
        path:    AppRoutes.splash,
        builder: (_, __) => const SplashScreen(),
      ),
      GoRoute(
        path:    AppRoutes.login,
        builder: (_, __) => const LoginScreen(),
      ),

      // ── Employee shell ────────────────────────────────────────────────
      GoRoute(
        path:    AppRoutes.employeeHome,
        builder: (_, __) => const EmployeeHomeScreen(),
        routes: [
          GoRoute(
            path:    'notifications',
            builder: (_, __) => const _PlaceholderScreen('Notifications'),
          ),
          GoRoute(
            path:    'requests',
            builder: (_, __) => const _PlaceholderScreen('My Requests'),
          ),
          GoRoute(
            path:    'history',
            builder: (_, __) => const _PlaceholderScreen('Ride History'),
          ),
        ],
      ),

      // ── Driver shell ──────────────────────────────────────────────────
      GoRoute(
        path:    AppRoutes.driverHome,
        builder: (_, __) => const DriverHomeScreen(),
        routes: [
          GoRoute(
            path:    'active-trip',
            // tripId is required — reached only after TripStartScreen has
            // already started (or attached to) the trip in provider state.
            builder: (_, state) => ActiveTripScreen(tripId: state.extra as int),
          ),
          GoRoute(
            path:    'trip-start',
            // Phase 6 passes the tapped trip's id as `extra`.
            builder: (_, state) => TripStartScreen(tripId: state.extra as int),
          ),
          GoRoute(
            path:    'incidents/new',
            // Phase 9 — placeholder for now; tripId carried through ready to consume.
            builder: (_, state) => _PlaceholderScreen(
              'Report Incident',
              tripId: state.extra as int?,
            ),
          ),
          GoRoute(
            path:    'attendance',
            builder: (_, state) => AttendanceScreen(tripId: state.extra as int),
          ),
        ],
      ),
    ],

    errorBuilder: (_, state) => Scaffold(
      body: Center(
        child: Text('Route not found: ${state.uri}'),
      ),
    ),
  );
});

String _homeForRole(UserRole? role) {
  return switch (role) {
    UserRole.driver => AppRoutes.driverHome,
    _               => AppRoutes.employeeHome, // default for Employee, Admin, etc.
  };
}

// ── Placeholder — replaced screen by screen in later phases ──────────────

class _PlaceholderScreen extends StatelessWidget {
  final String title;
  final int?   tripId;
  const _PlaceholderScreen(this.title, {this.tripId});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Center(
        child: Text(
          tripId != null
              ? '$title — coming in a later phase (trip #$tripId)'
              : '$title — coming in a later phase',
        ),
      ),
    );
  }
}
