/// ActiveTripScreen — Phase 7: driver's in-progress trip view.
///
/// Map (route line + stop geofence circles + driver's live position) on top,
/// a glass panel with speed/next-stop/ETA/progress on the bottom, a always-
/// visible "Report Issue" FAB, and a hold-to-confirm "End Trip" button.
///
/// Heartbeat, the position stream, and the SignalR subscription all live in
/// DriverActiveTripNotifier (started by TripStartScreen before navigating
/// here) — they keep running even if the driver navigates to Passengers or
/// Report Issue and back, which is correct: the trip stays live system-wide
/// until it's actually ended, not just while this screen is on top.
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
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

const _defaultCentre = LatLng(30.06, 31.24); // Cairo
const _tileUrl =
    'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png';

class ActiveTripScreen extends ConsumerStatefulWidget {
  final int tripId;
  const ActiveTripScreen({super.key, required this.tripId});

  @override
  ConsumerState<ActiveTripScreen> createState() => _ActiveTripScreenState();
}

class _ActiveTripScreenState extends ConsumerState<ActiveTripScreen> {
  final _mapController = MapController();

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

  @override
  Widget build(BuildContext context) {
    final state        = ref.watch(driverActiveTripProvider);
    final uploadState  = ref.watch(locationUploadProvider);

    // "Active trip" = the backend hasn't told us it's over yet.
    // "Assigned driver" = reaching this screen already requires being the
    // Driver who started/attached to this trip (role-gated routing, and
    // driver schedules only ever list the current driver's own trips) —
    // this re-checks the role defensively rather than trusting navigation
    // alone, since TripStartedDto doesn't carry a driverId to compare against.
    final hasActiveTrip = !state.wasClosedRemotely;
    final isDriver      = ref.watch(authProvider).user?.isDriver ?? false;
    final canManagePassengers = hasActiveTrip && isDriver;

    // TripAutoClosed / a 404'd heartbeat both mean the backend already
    // considers this trip over — leave the screen automatically.
    ref.listen(driverActiveTripProvider, (prev, next) {
      if (next.wasClosedRemotely && prev?.wasClosedRemotely != true) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(next.bannerMessage ?? 'Trip ended.'), behavior: SnackBarBehavior.floating),
        );
        context.go('/driver');
      }
    });

    return Scaffold(
      backgroundColor: _bg,
      body: Stack(
        children: [
          _MapLayer(mapController: _mapController, state: state),

          // GPS permission denied — most severe, since tracking never even
          // started. Shown above the offline/stale banners.
          if (state.gpsPermissionDenied)
            Positioned(
              top:   MediaQuery.of(context).padding.top + 8,
              left:  16,
              right: 16,
              child: _Banner(
                message: state.bannerMessage ?? 'GPS permission required to start tracking.',
                color:   Colors.red,
                icon:    Icons.location_off_rounded,
              ),
            ),

          // Offline GPS buffering banner (Phase 8) — shown above stale banner
          if (!uploadState.isOnline)
            Positioned(
              top:   MediaQuery.of(context).padding.top + (state.gpsPermissionDenied ? 56 : 8),
              left:  16,
              right: 16,
              child: _Banner(
                message: 'Offline — buffering GPS'
                    '${uploadState.pendingCount > 0 ? ' (${uploadState.pendingCount} pts)' : ''}',
                color: const Color(0xFFF59E0B), // amber
                icon:  Icons.cloud_off_rounded,
              ),
            ),

          if (state.isTripStale)
            Positioned(
              top:   MediaQuery.of(context).padding.top
                  + (state.gpsPermissionDenied ? 56 : 0)
                  + (uploadState.isOnline ? 8 : 56),
              left:  16,
              right: 16,
              child: _Banner(
                message: state.bannerMessage ?? 'Signal lost',
                color:   Colors.orange,
                icon:    Icons.signal_wifi_off,
              ),
            ),

          _BottomPanel(
            state:  state,
            onEnd:  _endTrip,
            canManagePassengers: canManagePassengers,
            onPassengers: () {
              HapticFeedback.lightImpact();
              context.go('/driver/attendance', extra: widget.tripId);
            },
          ),
        ],
      ),
      // Lifted well clear of the bottom glass panel — that panel isn't a
      // Scaffold-managed bottomNavigationBar (it's a Positioned widget in
      // the body Stack), so Scaffold has no way to know its height and
      // would otherwise place the FAB right on top of the Passengers/End
      // Trip buttons when the panel is at its tallest.
      floatingActionButton: Padding(
        padding: const EdgeInsets.only(bottom: 230),
        child: FloatingActionButton.extended(
          heroTag:   'reportIssueFab',
          onPressed: () {
            HapticFeedback.mediumImpact();
            context.go('/driver/incidents/new', extra: widget.tripId);
          },
          backgroundColor: Colors.red,
          foregroundColor: Colors.white,
          icon:  const Icon(Icons.warning_amber_rounded),
          label: const Text('Report Issue'),
        ),
      ),
    );
  }
}

// ── Map ───────────────────────────────────────────────────────────────────

class _MapLayer extends StatelessWidget {
  final MapController              mapController;
  final DriverActiveTripState      state;

  const _MapLayer({required this.mapController, required this.state});

  @override
  Widget build(BuildContext context) {
    final pos = state.position;
    final driverLatLng = pos != null ? LatLng(pos.latitude, pos.longitude) : null;
    final stops = state.trip?.stops ?? const <TripStopDto>[];
    final sortedStops = [...stops]..sort((a, b) => a.stopOrder.compareTo(b.stopOrder));

    return SizedBox(
      height: MediaQuery.of(context).size.height * 0.55,
      child: FlutterMap(
        mapController: mapController,
        options: MapOptions(
          initialCenter: driverLatLng ?? _defaultCentre,
          initialZoom:   driverLatLng != null ? 15 : 12,
        ),
        children: [
          TileLayer(
            urlTemplate: _tileUrl,
            userAgentPackageName: 'com.mcv.mcvbus_mobile',
            maxZoom: 19,
          ),

          // Route line through the stops, in order
          if (sortedStops.length >= 2)
            PolylineLayer(
              polylines: [
                Polyline(
                  points: sortedStops.map((s) => LatLng(s.latitude, s.longitude)).toList(),
                  color:  _blue.withAlpha(150),
                  strokeWidth: 3,
                ),
              ],
            ),

          // Geofence circles
          if (sortedStops.isNotEmpty)
            CircleLayer(
              circles: sortedStops.map((s) {
                final passed = state.arrivedStopIds.contains(s.stopId);
                final isNext = s.stopId == state.nextStopId;
                return CircleMarker(
                  point:  LatLng(s.latitude, s.longitude),
                  radius: s.geofenceRadius,
                  useRadiusInMeter: true,
                  color: (passed ? _amber : (isNext ? _blue : _grey)).withAlpha(30),
                  borderColor: passed ? _amber : (isNext ? _blue : _grey),
                  borderStrokeWidth: 1.5,
                );
              }).toList(),
            ),

          // Stop markers
          if (sortedStops.isNotEmpty)
            MarkerLayer(
              markers: sortedStops.map((s) {
                final passed = state.arrivedStopIds.contains(s.stopId);
                final isNext = s.stopId == state.nextStopId;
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
            ),

          // Driver's own live position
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
  final String  message;
  final Color   color;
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

class _BottomPanel extends StatelessWidget {
  final DriverActiveTripState state;
  final VoidCallback          onEnd;
  final VoidCallback          onPassengers;
  final bool                  canManagePassengers;

  const _BottomPanel({
    required this.state,
    required this.onEnd,
    required this.onPassengers,
    required this.canManagePassengers,
  });

  double? get _speedKmh {
    final speed = state.position?.speed;
    if (speed == null) return null;
    return (speed * 3.6).clamp(0, double.infinity);
  }

  String? get _nextStopName {
    final stops = state.trip?.stops;
    if (stops == null || state.nextStopId == null) return null;
    for (final s in stops) {
      if (s.stopId == state.nextStopId) return 'Stop #${s.stopOrder}';
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.bottomCenter,
      child: SafeArea(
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
                            state.etaMinutes != null ? '${state.etaMinutes} min · ${state.etaSource == 'historical' ? 'learned' : 'estimated'}' : '—',
                            style: const TextStyle(color: Colors.white54, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),

                const SizedBox(height: 12),
                _StopDots(state: state),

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
                  enabled: !state.isEnding,
                  onConfirmed: onEnd,
                ),
                if (state.endError != null) ...[
                  const SizedBox(height: 6),
                  Text(state.endError!, style: const TextStyle(color: Colors.red, fontSize: 12), textAlign: TextAlign.center),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _StopDots extends StatelessWidget {
  final DriverActiveTripState state;
  const _StopDots({required this.state});

  @override
  Widget build(BuildContext context) {
    final stops = state.trip?.stops;
    if (stops == null || stops.isEmpty) {
      return const Text('—', style: TextStyle(color: Colors.white24, fontSize: 12));
    }
    final sorted = [...stops]..sort((a, b) => a.stopOrder.compareTo(b.stopOrder));

    return Row(
      children: sorted.map((s) {
        final passed = state.arrivedStopIds.contains(s.stopId);
        final isNext = s.stopId == state.nextStopId;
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
