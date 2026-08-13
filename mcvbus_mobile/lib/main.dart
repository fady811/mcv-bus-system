/// MCV Smart Bus — Mobile App entry point.
///
/// Dependency wiring (manual DI):
///   FlutterSecureStorage     → AuthNotifier
///   Dio (interceptors)       → AuthApi → AuthService
///   Dio (interceptors)       → TripsApi → TripService
///   SignalRService           → TripService
///   Dio (interceptors)       → NotificationsApi → NotificationService
///   Dio (interceptors)       → RequestsApi → RequestNotifier
///   GoRouter                 → AppRouter (reads auth state)
///
/// Firebase is initialised before [runApp] so FCM works from the first frame.
/// TODO: run `flutterfire configure` to generate lib/firebase_options.dart.
library;

import 'package:flutter/foundation.dart' show kIsWeb, debugPrint;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:dio/dio.dart';
import 'package:firebase_core/firebase_core.dart';

import 'api/client.dart';
import 'api/auth_api.dart';
import 'api/incidents_api.dart';
import 'api/trips_api.dart';
import 'api/notifications_api.dart';
import 'api/requests_api.dart';
import 'db/location_db.dart';
import 'services/auth_service.dart';
import 'services/incident_service.dart';
import 'services/location_service.dart';
import 'services/profile_service.dart';
import 'services/signalr_service.dart';
import 'services/trip_service.dart';
import 'services/driver_trip_service.dart';
import 'services/notification_service.dart';
import 'store/auth_provider.dart';
import 'store/trip_provider.dart' show TripNotifier, tripsApiProvider, signalRServiceProvider, tripServiceProvider, tripProvider;
import 'store/trip_history_provider.dart' show TripHistoryNotifier, tripHistoryProvider;
import 'store/driver_schedule_provider.dart' show DriverScheduleNotifier, driverScheduleProvider;
import 'store/driver_active_trip_provider.dart' show DriverActiveTripNotifier, driverTripServiceProvider, driverActiveTripProvider;
import 'store/incident_provider.dart' show IncidentNotifier, incidentServiceProvider, incidentProvider;
import 'store/location_upload_provider.dart' show LocationUploadNotifier, locationServiceProvider, locationUploadProvider;
import 'store/profile_provider.dart' show ProfileNotifier, profileServiceProvider, profileProvider;
import 'store/notification_provider.dart' show NotificationNotifier, notificationsApiProvider, notificationServiceProvider, notificationProvider;
import 'store/request_provider.dart' show RequestNotifier, requestsApiProvider, requestProvider;
import 'router/app_router.dart';
import 'screens/auth/splash_screen.dart' show authApiProvider, authServiceProvider;
import 'utils/constants.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Firebase requires explicit FirebaseOptions on web.
  // This is a mobile app — skip Firebase init when running in a browser
  // (e.g. during development with `flutter run -d chrome`).
  // On Android/iOS it reads from google-services.json / GoogleService-Info.plist.
  // TODO(setup): run `flutterfire configure` to generate firebase_options.dart,
  //              then replace the guard below with:
  //              await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  if (!kIsWeb) {
    try {
      await Firebase.initializeApp();
    } catch (e) {
      // Placeholder config — Firebase features (FCM) will not work until
      // `flutterfire configure` is run and real options are added.
      debugPrint('[main] Firebase init skipped: $e');
    }
  }

  runApp(const ProviderScope(child: McvBusApp()));
}

// ── Root widget ───────────────────────────────────────────────────────────

class McvBusApp extends ConsumerStatefulWidget {
  const McvBusApp({super.key});

  @override
  ConsumerState<McvBusApp> createState() => _McvBusAppState();
}

class _McvBusAppState extends ConsumerState<McvBusApp> {
  late final Dio                 _dio;
  late final AuthApi             _authApi;
  late final AuthService         _authService;
  late final TripsApi            _tripsApi;
  late final SignalRService      _signalR;
  late final TripService         _tripService;
  late final DriverTripService   _driverTripService;
  late final IncidentsApi        _incidentsApi;
  late final IncidentService     _incidentService;
  late final LocationDb          _locationDb;
  late final LocationService     _locationService;
  late final ProfileService      _profileService;
  late final NotificationsApi    _notificationsApi;
  late final NotificationService _notificationService;
  late final RequestsApi         _requestsApi;

  @override
  void initState() {
    super.initState();
    _buildDependencies();
  }

  void _buildDependencies() {
    final storage      = ref.read(secureStorageProvider);
    final authNotifier = ref.read(authProvider.notifier);

    // Bare Dio for the refresh call — no auth interceptor to avoid recursion
    final refreshDio = Dio(
      BaseOptions(
        baseUrl:        AppConstants.baseUrl,
        connectTimeout: const Duration(seconds: AppConstants.connectTimeoutSeconds),
        receiveTimeout: const Duration(seconds: AppConstants.receiveTimeoutSeconds),
      ),
    );
    final refreshApi = AuthApi(refreshDio);

    _dio = buildDio(
      storage:        storage,
      getAccessToken: () async => authNotifier.accessToken,
      refreshAccessToken: (rt) async {
        final tempService = AuthService(refreshApi, authNotifier);
        return tempService.refresh(rt);
      },
      onLogout: authNotifier.logout,
    );

    _authApi     = AuthApi(_dio);
    _authService = AuthService(_authApi, authNotifier);
    _tripsApi    = TripsApi(_dio);

    // SignalR reads the access token lazily on connect, so the closure is safe
    // even when called before login completes.
    _signalR = SignalRService(
      getAccessToken: () => authNotifier.accessToken ?? '',
    );

    _tripService         = TripService(_tripsApi, _signalR);
    // Reuses the same SignalRService instance as the employee TripService —
    // one user is only ever Employee or Driver at a time, so one hub
    // connection per app session is correct.
    _driverTripService   = DriverTripService(_tripsApi, _signalR);
    _incidentsApi        = IncidentsApi(_dio);
    _incidentService     = IncidentService(_incidentsApi);
    _locationDb          = LocationDb();
    _locationService     = LocationService(_tripsApi, _locationDb);
    _profileService      = ProfileService(_authApi, authNotifier);
    _notificationsApi    = NotificationsApi(_dio);
    _notificationService = NotificationService(_notificationsApi);
    _requestsApi         = RequestsApi(_dio);
  }

  @override
  Widget build(BuildContext context) {
    return ProviderScope(
      overrides: [
        authApiProvider.overrideWithValue(_authApi),
        authServiceProvider.overrideWithValue(_authService),
        tripsApiProvider.overrideWithValue(_tripsApi),
        signalRServiceProvider.overrideWithValue(_signalR),
        tripServiceProvider.overrideWithValue(_tripService),
        // Override the NotifierProviders so their .build() runs in this scope
        // where the service providers are properly wired.
        tripProvider.overrideWith(TripNotifier.new),
        tripHistoryProvider.overrideWith(TripHistoryNotifier.new),
        driverScheduleProvider.overrideWith(DriverScheduleNotifier.new),
        driverTripServiceProvider.overrideWithValue(_driverTripService),
        driverActiveTripProvider.overrideWith(DriverActiveTripNotifier.new),
        incidentServiceProvider.overrideWithValue(_incidentService),
        incidentProvider.overrideWith(IncidentNotifier.new),
        locationServiceProvider.overrideWithValue(_locationService),
        locationUploadProvider.overrideWith(LocationUploadNotifier.new),
        profileServiceProvider.overrideWithValue(_profileService),
        profileProvider.overrideWith(ProfileNotifier.new),
        notificationsApiProvider.overrideWithValue(_notificationsApi),
        notificationServiceProvider.overrideWithValue(_notificationService),
        notificationProvider.overrideWith(NotificationNotifier.new),
        requestsApiProvider.overrideWithValue(_requestsApi),
        requestProvider.overrideWith(RequestNotifier.new),
      ],
      child: Consumer(
        builder: (context, ref, _) {
          final router = ref.watch(appRouterProvider);
          return MaterialApp.router(
            title:                      'MCV Bus',
            debugShowCheckedModeBanner: false,
            theme:                      _buildTheme(),
            routerConfig:               router,
          );
        },
      ),
    );
  }

  ThemeData _buildTheme() {
    const amber  = Color(0xFFF59E0B);
    const surface = Color(0xFF161B22);
    const bg      = Color(0xFF0D1117);

    return ThemeData(
      useMaterial3: true,
      colorScheme:  ColorScheme.dark(
        primary:   amber,
        surface:   surface,
        onPrimary: Colors.black,
      ),
      scaffoldBackgroundColor: bg,
      appBarTheme: const AppBarTheme(
        backgroundColor: surface,
        foregroundColor: Colors.white,
        elevation:       0,
        centerTitle:     false,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled:    true,
        fillColor: Colors.white.withAlpha(13),
        labelStyle: const TextStyle(color: Colors.white54),
        hintStyle:  const TextStyle(color: Colors.white24),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide:   const BorderSide(color: Colors.white12),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide:   const BorderSide(color: Colors.white12),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide:   const BorderSide(color: amber, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide:   const BorderSide(color: Colors.red),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: amber,
          foregroundColor: Colors.black,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          padding: const EdgeInsets.symmetric(vertical: 16),
          textStyle: const TextStyle(
            fontSize:   16,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor:    surface,
        indicatorColor:     amber.withAlpha(51),
        iconTheme:          WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const IconThemeData(color: amber);
          }
          return const IconThemeData(color: Colors.white54);
        }),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const TextStyle(color: amber, fontSize: 12);
          }
          return const TextStyle(color: Colors.white54, fontSize: 12);
        }),
      ),
    );
  }
}
