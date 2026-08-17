/// ActiveTripScreen — Phase 7: driver's in-progress trip view.
///
/// Full-screen map (route line + stop geofence circles + driver's live
/// position) as the background layer, with a glass bottom panel
/// (speed / next-stop / passengers / end-trip) overlaid at the bottom, and
/// a right-side FAB column (My Location + Report Issue) sitting just above
/// that panel in the bottom-right corner.
///
/// Layout stack (bottom → top):
///   1. [Positioned.fill]  _MapLayer — full-screen, fully interactive.
///   2. [Positioned top]   Status banners (GPS / offline / stale).
///   3. [Positioned bottom] _BottomPanel glass sheet.
///   4. [Positioned right]  My Location + Report Issue FABs.
///
/// The panel uses `Positioned(left:0, right:0, bottom:0)` — NOT a bare
/// `Align(bottomCenter)`.  A bare Align expands to fill the whole Stack and
/// absorbs every touch even where the glass card is not visible, blocking map
/// interaction.  Positioned with intrinsic height anchors the widget only to
/// the area it actually occupies.
///
/// Heartbeat, the position stream, and the SignalR subscription all live in
/// DriverActiveTripNotifier (started by TripStartScreen before navigating
/// here) — they keep running even if the driver navigates to Passengers or
/// Report Issue and back.
///
/// Performance note (map rebuild storm fix):
///   MapOptions.initialCenter must stay fixed after first build — flutter_map
///   compares MapOptions by value, and a changing initialCenter makes every
///   GPS tick look like a new options object. That inequality propagates
///   into MapControllerImpl's ValueNotifier (which has no `==` override),
///   forcing every layer — tiles, polyline, geofence circles, stop markers —
///   to rebuild even though only the driver's own marker actually moved.
///   The camera now follows the driver via `mapController.move()` (an
///   imperative call from a `ref.listen`, not a rebuild), and the static
///   layers (route line, geofences, stop markers) are cached in State and
///   only rebuilt when the stop list, arrived set, or next stop actually
///   change — not on every position tick.
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import 'package:geolocator/geolocator.dart' show Position;
import '../../models/trip.dart';
import '../../store/auth_provider.dart';
import '../../store/driver_active_trip_provider.dart';
import '../../store/location_upload_provider.dart';
import '../../utils/result.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/hold_to_confirm_button.dart';
import '../../widgets/pulse_ring.dart';

const _amber   = Color(0xFFF59E0B);
const _blue    = Color(0xFF3B82F6);
const _grey    = Color(0xFF6B7280);
const _bg      = Color(0xFF0D1117);

const _defaultCentre = LatLng(30.0444, 31.2357); // Cairo
const _trackingZoom  = 15.0;

// Standard (non-retina) tiles — @2x tiles are 4× the pixel count to decode
// and hold in the image cache, unnecessary weight on a mobile device.
const _tileUrl =
    'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png';

class ActiveTripScreen extends ConsumerStatefulWidget {
  final int tripId;
  const ActiveTripScreen({super.key, required this.tripId});

  @override
  ConsumerState<ActiveTripScreen> createState() => _ActiveTripScreenState();
}

class _ActiveTripScreenState extends ConsumerState<ActiveTripScreen> {
  final _mapController = MapController();

  // ── Cached static map layers ──────────────────────────────────────────
  // Rebuilt only when the stop list, arrived set, or next stop changes —
  // not on every GPS tick. Reusing the same widget instances lets
  // flutter_map's CustomPainters skip repainting (their `shouldRepaint`
  // compares the data list by reference/equality).
  List<TripStopDto>? _cachedStopsRef;
  Set<int>            _cachedArrivedStopIds = const {};
  int?                _cachedNextStopId;

  PolylineLayer? _routeLineLayer;
  CircleLayer?   _geofenceLayer;
  MarkerLayer?   _stopMarkerLayer;

  Future<void> _endTrip() async {
    final result = await ref.read(driverActiveTripProvider.notifier).endTrip(widget.tripId);
    if (!mounted) return;

    switch (result) {
      case Success():
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Trip completed'), behavior: SnackBarBehavior.floating),
        );
        context.go('/driver');
      case Failure(:final message):
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(message), backgroundColor: Colors.red, behavior: SnackBarBehavior.floating),
        );
    }
  }

  /// Snaps the map camera back to the driver's current GPS position.
  /// Called by the "My Location" FAB after the driver has manually panned away.
  void _snapToMyLocation() {
    final pos = ref.read(driverActiveTripProvider).position;
    if (pos != null) {
      _mapController.move(LatLng(pos.latitude, pos.longitude), _trackingZoom);
    }
  }

  /// Rebuilds the cached static layers only if the stops, arrived set, or
  /// next stop actually changed since the last call. Called from build()
  /// on every rerun — cheap when nothing relevant changed (identity/value
  /// checks only), and only does real work on a StopArrived event.
  void _updateStaticLayers(List<TripStopDto> stops, Set<int> arrivedStopIds, int? nextStopId) {
    final stopsChanged    = !identical(stops, _cachedStopsRef);
    final arrivedChanged  = !_setEquals(arrivedStopIds, _cachedArrivedStopIds);
    final nextStopChanged = nextStopId != _cachedNextStopId;

    if (_routeLineLayer != null && !stopsChanged && !arrivedChanged && !nextStopChanged) {
      return; // nothing relevant changed — keep the cached layer instances
    }

    _cachedStopsRef        = stops;
    _cachedArrivedStopIds  = arrivedStopIds;
    _cachedNextStopId      = nextStopId;

    final sortedStops = [...stops]..sort((a, b) => a.stopOrder.compareTo(b.stopOrder));

    _routeLineLayer = sortedStops.length >= 2
        ? PolylineLayer(
            polylines: [
              Polyline(
                points: sortedStops.map((s) => LatLng(s.latitude, s.longitude)).toList(),
                color:  _blue.withAlpha(150),
                strokeWidth: 3,
              ),
            ],
          )
        : null;

    _geofenceLayer = sortedStops.isNotEmpty
        ? CircleLayer(
            circles: sortedStops.map((s) {
              final passed = arrivedStopIds.contains(s.stopId);
              final isNext = s.stopId == nextStopId;
              return CircleMarker(
                point:  LatLng(s.latitude, s.longitude),
                radius: s.geofenceRadius,
                useRadiusInMeter: true,
                color: (passed ? _amber : (isNext ? _blue : _grey)).withAlpha(30),
                borderColor: passed ? _amber : (isNext ? _blue : _grey),
                borderStrokeWidth: 1.5,
              );
            }).toList(),
          )
        : null;

    _stopMarkerLayer = sortedStops.isNotEmpty
        ? MarkerLayer(
            markers: sortedStops.map((s) {
              final passed = arrivedStopIds.contains(s.stopId);
              final isNext = s.stopId == nextStopId;
              final color  = passed ? _amber : (isNext ? _blue : _grey);
              return Marker(
                point:  LatLng(s.latitude, s.longitude),
                width:  16,
                height: 16,
                child:  Container(
                  decoration: BoxDecoration(color: color, shape: BoxShape.circle, border: Border.all(color: Colors.black, width: 1)),
                ),
              );
            }).toList(),
          )
        : null;
  }

  static bool _setEquals(Set<int> a, Set<int> b) {
    if (identical(a, b)) return true;
    if (a.length != b.length) return false;
    return a.containsAll(b);
  }

  @override
  Widget build(BuildContext context) {
    // ── Fields that affect non-map UI — watched individually so this
    // build() only reruns when the specific field it needs changes, not on
    // every GPS tick (position is deliberately NOT watched here). ─────────
    final wasClosedRemotely   = ref.watch(driverActiveTripProvider.select((s) => s.wasClosedRemotely));
    final gpsPermissionDenied = ref.watch(driverActiveTripProvider.select((s) => s.gpsPermissionDenied));
    final bannerMessage       = ref.watch(driverActiveTripProvider.select((s) => s.bannerMessage));
    final isTripStale         = ref.watch(driverActiveTripProvider.select((s) => s.isTripStale));
    final isEnding            = ref.watch(driverActiveTripProvider.select((s) => s.isEnding));
    final endError            = ref.watch(driverActiveTripProvider.select((s) => s.endError));
    final trip                = ref.watch(driverActiveTripProvider.select((s) => s.trip));
    final arrivedStopIds      = ref.watch(driverActiveTripProvider.select((s) => s.arrivedStopIds));
    final nextStopId          = ref.watch(driverActiveTripProvider.select((s) => s.nextStopId));
    final etaMinutes          = ref.watch(driverActiveTripProvider.select((s) => s.etaMinutes));
    final etaSource           = ref.watch(driverActiveTripProvider.select((s) => s.etaSource));
    // Speed badge needs live position, so it's watched (affects non-map UI) —
    // unlike the map camera, this doesn't feed into MapOptions, so it can't
    // trigger the flutter_map rebuild cascade.
    final position = ref.watch(driverActiveTripProvider.select((s) => s.position));

    final uploadState = ref.watch(locationUploadProvider);

    // "Active trip" = the backend hasn't told us it's over yet.
    final hasActiveTrip = !wasClosedRemotely;
    final isDriver      = ref.watch(authProvider).user?.isDriver ?? false;
    final canManagePassengers = hasActiveTrip && isDriver;

    // TripAutoClosed / a 404'd heartbeat both mean the backend already
    // considers this trip over — leave the screen automatically.
    ref.listen(driverActiveTripProvider.select((s) => (s.wasClosedRemotely, s.bannerMessage)), (prev, next) {
      if (next.$1 && prev?.$1 != true) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(next.$2 ?? 'Trip ended.'), behavior: SnackBarBehavior.floating),
        );
        context.go('/driver');
      }
    });

    // Camera follows the driver imperatively — this does NOT rebuild the
    // widget tree or touch MapOptions, so it can't retrigger flutter_map's
    // internal "options changed" cascade.
    ref.listen(driverActiveTripProvider.select((s) => s.position), (prev, next) {
      if (next != null) {
        _mapController.move(LatLng(next.latitude, next.longitude), _trackingZoom);
      }
    });

    _updateStaticLayers(trip?.stops ?? const <TripStopDto>[], arrivedStopIds, nextStopId);

    return Scaffold(
      backgroundColor: _bg,
      // No floatingActionButton — FABs live in the body Stack so they can be
      // precisely positioned relative to the glass panel without the Scaffold
      // guessing an offset.
      body: Stack(
        children: [

          // ── Layer 1: full-screen map background ──────────────────────
          _MapLayer(
            mapController:   _mapController,
            position:        position,
            routeLineLayer:  _routeLineLayer,
            geofenceLayer:   _geofenceLayer,
            stopMarkerLayer: _stopMarkerLayer,
          ),

          // ── Layer 2: status banners (top) ─────────────────────────────
          // GPS permission denied — most severe, shown above offline/stale.
          if (gpsPermissionDenied)
            Positioned(
              top:   MediaQuery.of(context).padding.top + 8,
              left:  16,
              right: 16,
              child: _Banner(
                message: bannerMessage ?? 'GPS permission required to start tracking.',
                color:   Colors.red,
                icon:    Icons.location_off_rounded,
              ),
            ),

          // Offline GPS buffering banner (Phase 8).
          if (!uploadState.isOnline)
            Positioned(
              top:   MediaQuery.of(context).padding.top + (gpsPermissionDenied ? 56 : 8),
              left:  16,
              right: 16,
              child: _Banner(
                message: 'Offline — buffering GPS'
                    '${uploadState.pendingCount > 0 ? ' (${uploadState.pendingCount} pts)' : ''}',
                color: const Color(0xFFF59E0B),
                icon:  Icons.cloud_off_rounded,
              ),
            ),

          if (isTripStale)
            Positioned(
              top:   MediaQuery.of(context).padding.top
                  + (gpsPermissionDenied ? 56 : 0)
                  + (uploadState.isOnline ? 8 : 56),
              left:  16,
              right: 16,
              child: _Banner(
                message: bannerMessage ?? 'Signal lost',
                color:   Colors.orange,
                icon:    Icons.signal_wifi_off,
              ),
            ),

          // ── Layer 3: bottom glass panel ───────────────────────────────
          // Positioned with intrinsic height — anchored only to the bottom
          // of the screen, sized to wrap its content. A bare Align(bottom)
          // in a Stack expands to fill the whole screen and absorbs touches
          // across the entire map, which is why we use Positioned here.
          Positioned(
            left:   0,
            right:  0,
            bottom: 0,
            child: _BottomPanel(
              trip:                trip,
              position:            position,
              nextStopId:          nextStopId,
              etaMinutes:          etaMinutes,
              etaSource:           etaSource,
              arrivedStopIds:      arrivedStopIds,
              isEnding:            isEnding,
              endError:            endError,
              onEnd:               _endTrip,
              canManagePassengers: canManagePassengers,
              onPassengers: () {
                HapticFeedback.lightImpact();
                context.go('/driver/attendance', extra: widget.tripId);
              },
            ),
          ),

          // ── Layer 4: bottom-right FAB column ──────────────────────────
          // My Location (top) and Report Issue (below) sit in the bottom-
          // right corner, above the glass panel.
          // `Positioned(bottom: 16)` + `SafeArea` + `Padding(bottom: 200)`
          // clears the glass panel on both Android (no safe area inset) and
          // iPhone (34 px safe area inset) while staying well clear of the
          // map centre so they don't block the driver's view of the route.
          Positioned(
            right:  16,
            bottom: 16,
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.only(bottom: 200),
                child: Column(
                  mainAxisSize:     MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [

                    // My Location — snaps camera back to driver after panning
                    FloatingActionButton.small(
                      heroTag:         'myLocationFab',
                      onPressed:       _snapToMyLocation,
                      backgroundColor: Colors.white.withAlpha(26),
                      foregroundColor: Colors.white,
                      tooltip:         'My location',
                      child: const Icon(Icons.my_location_rounded),
                    ),

                    const SizedBox(height: 8),

                    // Report Issue — opens incident-reporting screen
                    FloatingActionButton(
                      heroTag:         'reportIssueFab',
                      onPressed: () {
                        HapticFeedback.mediumImpact();
                        context.go('/driver/incidents/new', extra: widget.tripId);
                      },
                      backgroundColor: Colors.red,
                      foregroundColor: Colors.white,
                      tooltip:         'Report issue',
                      child: const Icon(Icons.warning_amber_rounded),
                    ),

                  ],
                ),
              ),
            ),
          ),

        ],
      ),
    );
  }
}

// ── Map ───────────────────────────────────────────────────────────────────

class _MapLayer extends StatelessWidget {
  final MapController   mapController;
  final Position?       position;
  final PolylineLayer?  routeLineLayer;
  final CircleLayer?    geofenceLayer;
  final MarkerLayer?    stopMarkerLayer;

  const _MapLayer({
    required this.mapController,
    required this.position,
    required this.routeLineLayer,
    required this.geofenceLayer,
    required this.stopMarkerLayer,
  });

  @override
  Widget build(BuildContext context) {
    final driverLatLng = position != null ? LatLng(position!.latitude, position!.longitude) : null;

    // Fills the whole parent Stack — the map is the full-screen background
    // layer. The glass panel and FABs are overlaid via their own Positioned
    // widgets later in the same Stack, so the map remains fully interactive
    // everywhere the panel/FABs don't physically cover.
    return Positioned.fill(
      child: FlutterMap(
        mapController: mapController,
        // initialCenter/initialZoom are fixed — the camera is moved
        // imperatively via mapController.move() as GPS updates arrive (see
        // the ref.listen in _ActiveTripScreenState.build()). A changing
        // initialCenter here would make MapOptions compare unequal on every
        // tick, forcing every layer to rebuild for nothing.
        options: const MapOptions(
          initialCenter: _defaultCentre,
          initialZoom:   _trackingZoom,
        ),
        children: [
          TileLayer(
            urlTemplate: _tileUrl,
            userAgentPackageName: 'com.mcv.mcvbus_mobile',
            maxZoom: 19,
          ),

          // Cached — only rebuilt by _updateStaticLayers() when stops,
          // arrivedStopIds, or nextStopId actually change.
          if (routeLineLayer != null) routeLineLayer!,
          if (geofenceLayer != null) geofenceLayer!,
          if (stopMarkerLayer != null) stopMarkerLayer!,

          // Driver's own live position — the only layer that legitimately
          // needs to rebuild on every GPS tick.
          if (driverLatLng != null)
            MarkerLayer(
              markers: [
                Marker(
                  point:  driverLatLng,
                  width:  56,
                  height: 56,
                  child:  PulseRing(
                    color: _amber,
                    outerDiameter: 56,
                    child: Container(
                      width: 20, height: 20,
                      decoration: const BoxDecoration(color: _amber, shape: BoxShape.circle),
                      child: const Icon(Icons.navigation, color: Colors.black, size: 12),
                    ),
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }
}

// ── Banner ────────────────────────────────────────────────────────────────

class _Banner extends StatelessWidget {
  final String   message;
  final Color    color;
  final IconData icon;

  const _Banner({
    required this.message,
    required this.color,
    this.icon = Icons.signal_wifi_off,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color:        color.withAlpha(38),
        borderRadius: BorderRadius.circular(10),
        border:       Border.all(color: color.withAlpha(77)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 16),
          const SizedBox(width: 8),
          Expanded(child: Text(message, style: TextStyle(color: color, fontSize: 12))),
        ],
      ),
    );
  }
}

// ── Bottom panel ──────────────────────────────────────────────────────────
//
// Rendered inside `Positioned(left:0, right:0, bottom:0)` in the body Stack,
// so this widget does NOT need its own Align wrapper — it just wraps its
// content in SafeArea + Padding and sizes to its content height.

class _BottomPanel extends StatelessWidget {
  final TripStartedDto? trip;
  final Position?       position;
  final int?            nextStopId;
  final int?            etaMinutes;
  final String?         etaSource;
  final Set<int>        arrivedStopIds;
  final bool            isEnding;
  final String?         endError;
  final VoidCallback    onEnd;
  final VoidCallback    onPassengers;
  final bool            canManagePassengers;

  const _BottomPanel({
    required this.trip,
    required this.position,
    required this.nextStopId,
    required this.etaMinutes,
    required this.etaSource,
    required this.arrivedStopIds,
    required this.isEnding,
    required this.endError,
    required this.onEnd,
    required this.onPassengers,
    required this.canManagePassengers,
  });

  double? get _speedKmh {
    final speed = position?.speed;
    if (speed == null) return null;
    return (speed * 3.6).clamp(0, double.infinity);
  }

  String? get _nextStopName {
    final stops = trip?.stops;
    if (stops == null || nextStopId == null) return null;
    for (final s in stops) {
      if (s.stopId == nextStopId) return 'Stop #${s.stopOrder}';
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    // SafeArea handles the bottom system inset (home-bar on iPhone, etc.).
    // No Align wrapper needed — the parent Positioned already anchors this
    // widget to the bottom of the screen.
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  // Speed
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Speed', style: TextStyle(color: Colors.white38, fontSize: 11)),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.baseline,
                          textBaseline: TextBaseline.alphabetic,
                          children: [
                            Text(
                              _speedKmh != null ? _speedKmh!.toStringAsFixed(0) : '—',
                              style: const TextStyle(color: Colors.white, fontSize: 28, fontWeight: FontWeight.bold, fontFamily: 'monospace'),
                            ),
                            const SizedBox(width: 4),
                            const Text('km/h', style: TextStyle(color: Colors.white38, fontSize: 12)),
                          ],
                        ),
                      ],
                    ),
                  ),
                  // Next stop / ETA
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        const Text('Next stop', style: TextStyle(color: Colors.white38, fontSize: 11)),
                        Text(
                          _nextStopName ?? 'All stops reached',
                          style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w600),
                        ),
                        Text(
                          etaMinutes != null ? '$etaMinutes min · ${etaSource == 'historical' ? 'learned' : 'estimated'}' : '—',
                          style: const TextStyle(color: Colors.white54, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 12),
              _StopDots(trip: trip, arrivedStopIds: arrivedStopIds, nextStopId: nextStopId),

              if (canManagePassengers) ...[
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: onPassengers,
                        icon:  const Icon(Icons.people_outline),
                        label: const Text('Passengers'),
                      ),
                    ),
                  ],
                ),
              ],
              const SizedBox(height: 10),
              HoldToConfirmButton(
                label:   'End Trip',
                icon:    Icons.stop_circle_outlined,
                color:   Colors.red,
                enabled: !isEnding,
                onConfirmed: onEnd,
              ),
              if (endError != null) ...[
                const SizedBox(height: 6),
                Text(endError!, style: const TextStyle(color: Colors.red, fontSize: 12), textAlign: TextAlign.center),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _StopDots extends StatelessWidget {
  final TripStartedDto? trip;
  final Set<int>        arrivedStopIds;
  final int?            nextStopId;

  const _StopDots({required this.trip, required this.arrivedStopIds, required this.nextStopId});

  @override
  Widget build(BuildContext context) {
    final stops = trip?.stops;
    if (stops == null || stops.isEmpty) {
      return const Text('—', style: TextStyle(color: Colors.white24, fontSize: 12));
    }
    final sorted = [...stops]..sort((a, b) => a.stopOrder.compareTo(b.stopOrder));

    return Row(
      children: sorted.map((s) {
        final passed = arrivedStopIds.contains(s.stopId);
        final isNext = s.stopId == nextStopId;
        final color  = passed ? _amber : (isNext ? _blue : _grey);
        return Padding(
          padding: const EdgeInsets.only(right: 6),
          child: Container(
            width:  isNext ? 12 : 8,
            height: isNext ? 12 : 8,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
        );
      }).toList(),
    );
  }
}
