/// TrackScreen — Phase 2: Employee "Track My Bus" live view.
///
/// Layout:
///   - Full-screen flutter_map with CartoDB dark tiles
///   - Amber pulsing bus marker (SignalR driven)
///   - Blue circle for the employee's pickup stop (static)
///   - Top overlay: route name chip + SignalR status
///   - Bottom glass sheet: bus plate, driver, ETA, stops-away, speed
///   - Empty state when no active trip
///   - Banner for stale / ended / auto-closed trip events
library;

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../../models/trip.dart';
import '../../store/auth_provider.dart';
import '../../store/trip_provider.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/pulse_ring.dart';
import '../../widgets/status_chip.dart';

// Default map centre — Cairo
const _defaultCentre = LatLng(30.06, 31.24);
const _defaultZoom   = 12.0;
const _trackingZoom  = 15.0;

// CartoDB Dark Matter tiles — no API key needed
const _tileUrl =
    'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png';

class TrackScreen extends ConsumerStatefulWidget {
  const TrackScreen({super.key});

  @override
  ConsumerState<TrackScreen> createState() => _TrackScreenState();
}

class _TrackScreenState extends ConsumerState<TrackScreen> {
  final _mapController = MapController();

  /// Polling fallback timer — fires every 30 s when SignalR is offline
  Timer? _pollTimer;

  /// Captured in initState — `ref` is unsafe to read inside dispose() once
  /// the widget tree is being torn down (StateError: "Using ref when a
  /// widget is about to or has been unmounted is unsafe").
  late final TripNotifier _tripNotifier;

  @override
  void initState() {
    super.initState();
    _tripNotifier = ref.read(tripProvider.notifier);
    // Load after first frame so providers are fully set up
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _tripNotifier.unsubscribe();
    super.dispose();
  }

  Future<void> _load() async {
    await ref.read(tripProvider.notifier).loadActiveTrip();
    _startPollingFallback();
  }

  /// Every 30 s: if no position arrived via SignalR, poll REST.
  void _startPollingFallback() {
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      final trip = ref.read(tripProvider).activeTrip;
      if (trip == null) return;
      ref.read(tripProvider.notifier).loadActiveTrip();
    });
  }

  void _centreOnBus(LatLng pos) {
    _mapController.move(pos, _trackingZoom);
  }

  // ── Build ─────────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(tripProvider);

    // Centre map on bus when position first arrives
    ref.listen(tripProvider, (prev, next) {
      if (prev?.busPosition == null && next.busPosition != null) {
        final pos = LatLng(
          next.busPosition!.latitude,
          next.busPosition!.longitude,
        );
        _centreOnBus(pos);
      }
    });

    return Scaffold(
      backgroundColor: const Color(0xFF0D1117),
      body: Stack(
        children: [
          // ── Map ──────────────────────────────────────────────────────────
          _MapLayer(
            mapController: _mapController,
            busPosition:   state.busPosition,
          ),

          // ── Loading shimmer ───────────────────────────────────────────────
          if (state.isLoading)
            const Center(child: CircularProgressIndicator(color: Color(0xFFF59E0B))),

          // ── Empty state ───────────────────────────────────────────────────
          if (!state.isLoading && !state.hasActiveTrip)
            const _NoTripOverlay(),

          // ── Top bar ───────────────────────────────────────────────────────
          if (state.hasActiveTrip)
            _TopBar(trip: state.activeTrip!),

          // ── Banner (stale / ended) ────────────────────────────────────────
          if (state.bannerMessage != null)
            _StatusBanner(
              message:  state.bannerMessage!,
              isStale:  state.isTripStale,
              hasTrip:  state.hasActiveTrip,
            ),

          // ── Bottom info sheet ─────────────────────────────────────────────
          if (state.hasActiveTrip)
            _BottomSheet(state: state),
        ],
      ),

      // Refresh FAB
      // heroTag must be unique across tabs — EmployeeHomeScreen's IndexedStack
      // keeps every tab (including RequestsScreen's FAB) mounted at once.
      floatingActionButton: FloatingActionButton(
        heroTag:   'trackRefreshFab',
        onPressed: _load,
        backgroundColor: const Color(0xFFF59E0B),
        foregroundColor: Colors.black,
        mini:            true,
        child:           const Icon(Icons.refresh),
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.miniEndFloat,
    );
  }
}

// ── Map layer ─────────────────────────────────────────────────────────────

class _MapLayer extends StatelessWidget {
  final MapController      mapController;
  final TripLocationDto?   busPosition;

  const _MapLayer({required this.mapController, this.busPosition});

  @override
  Widget build(BuildContext context) {
    final busLatLng = busPosition != null
        ? LatLng(busPosition!.latitude, busPosition!.longitude)
        : null;

    return FlutterMap(
      mapController: mapController,
      options: MapOptions(
        initialCenter: busLatLng ?? _defaultCentre,
        initialZoom:   busLatLng != null ? _trackingZoom : _defaultZoom,
        interactionOptions: const InteractionOptions(
          flags: InteractiveFlag.all,
        ),
      ),
      children: [
        // Dark tile layer
        TileLayer(
          urlTemplate: _tileUrl,
          userAgentPackageName: 'com.mcv.mcvbus_mobile',
          maxZoom: 19,
        ),

        // Bus marker with pulse ring
        if (busLatLng != null)
          MarkerLayer(
            markers: [
              Marker(
                point:  busLatLng,
                width:  56,
                height: 56,
                child:  PulseRing(
                  color:         const Color(0xFFF59E0B),
                  outerDiameter: 56,
                  child: Container(
                    width:  20,
                    height: 20,
                    decoration: const BoxDecoration(
                      color:  Color(0xFFF59E0B),
                      shape:  BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.directions_bus,
                      color: Colors.black,
                      size:  14,
                    ),
                  ),
                ),
              ),
            ],
          ),
      ],
    );
  }
}

// ── Top bar ───────────────────────────────────────────────────────────────

class _TopBar extends StatelessWidget {
  final ActiveTripDto trip;
  const _TopBar({required this.trip});

  @override
  Widget build(BuildContext context) {
    return Positioned(
      top:   MediaQuery.of(context).padding.top + 8,
      left:  16,
      right: 16,
      child: GlassCard(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            const Icon(Icons.route, color: Color(0xFFF59E0B), size: 18),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'Bus ${trip.busPlate}',
                style: const TextStyle(
                  color:      Colors.white,
                  fontWeight: FontWeight.w600,
                  fontSize:   14,
                ),
                overflow: TextOverflow.ellipsis,
              ),
            ),
            StatusChip.tripStatus(trip.status),
          ],
        ),
      ),
    );
  }
}

// ── Status banner (stale / ended) ─────────────────────────────────────────

class _StatusBanner extends StatelessWidget {
  final String message;
  final bool   isStale;
  final bool   hasTrip;

  const _StatusBanner({
    required this.message,
    required this.isStale,
    required this.hasTrip,
  });

  @override
  Widget build(BuildContext context) {
    final color = isStale ? Colors.orange : Colors.red;
    final icon  = isStale ? Icons.signal_wifi_off : Icons.info_outline;

    return Positioned(
      top:   MediaQuery.of(context).padding.top + (hasTrip ? 72 : 16),
      left:  16,
      right: 16,
      child: Container(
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
            Expanded(
              child: Text(
                message,
                style: TextStyle(color: color, fontSize: 12, height: 1.4),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ── Empty state ───────────────────────────────────────────────────────────

class _NoTripOverlay extends ConsumerWidget {
  const _NoTripOverlay();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: GlassCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.directions_bus_outlined,
                color: Color(0xFFF59E0B),
                size:  56,
              ),
              const SizedBox(height: 16),
              const Text(
                'No Active Trip',
                style: TextStyle(
                  color:      Colors.white,
                  fontSize:   18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                user != null
                    ? 'No bus is currently running on your assigned route.'
                    : 'Your bus will appear here when the driver starts the trip.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color:    Colors.white.withAlpha(153),
                  fontSize: 13,
                  height:   1.5,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Bottom info sheet ─────────────────────────────────────────────────────

class _BottomSheet extends StatelessWidget {
  final TripState state;
  const _BottomSheet({required this.state});

  @override
  Widget build(BuildContext context) {
    final trip     = state.activeTrip!;
    final position = state.busPosition;
    final eta      = state.eta;

    return Positioned(
      bottom: 16 + MediaQuery.of(context).padding.bottom,
      left:   16,
      right:  16,
      child: GlassCard(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize:  MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ── Bus / driver ──────────────────────────────────────────────
            Row(
              children: [
                Container(
                  padding:     const EdgeInsets.all(8),
                  decoration:  BoxDecoration(
                    color:        const Color(0xFFF59E0B).withAlpha(26),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.directions_bus_rounded,
                    color: Color(0xFFF59E0B),
                    size:  20,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        trip.busPlate,
                        style: const TextStyle(
                          color:      Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize:   15,
                        ),
                      ),
                      Text(
                        trip.driverName,
                        style: TextStyle(
                          color:    Colors.white.withAlpha(153),
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                ),
                if (position?.speed != null)
                  _SpeedBadge(speedKph: position!.speed!),
              ],
            ),

            const Divider(color: Colors.white12, height: 24),

            // ── ETA + stops away ──────────────────────────────────────────
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                // Large ETA number
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'ETA',
                      style: TextStyle(
                        color:    Colors.white.withAlpha(128),
                        fontSize: 11,
                        letterSpacing: 1,
                      ),
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Text(
                          eta != null ? '${eta.etaMinutes}' : '—',
                          style: const TextStyle(
                            color:      Colors.white,
                            fontSize:   40,
                            fontWeight: FontWeight.bold,
                            // Monospaced so digits don't jump
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                        const SizedBox(width: 4),
                        Text(
                          'min',
                          style: TextStyle(
                            color:    Colors.white.withAlpha(153),
                            fontSize: 14,
                          ),
                        ),
                        if (eta != null) ...[
                          const SizedBox(width: 8),
                          _ConfidenceDot(isHistorical: eta.isHistorical),
                        ],
                      ],
                    ),
                  ],
                ),

                const Spacer(),

                // Stops away
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      'Stops away',
                      style: TextStyle(
                        color:    Colors.white.withAlpha(128),
                        fontSize: 11,
                        letterSpacing: 1,
                      ),
                    ),
                    const SizedBox(height: 4),
                    _StopProgressDots(stopsAway: state.stopsAway),
                  ],
                ),
              ],
            ),

            // Last updated
            if (position != null) ...[
              const SizedBox(height: 12),
              _LastSeenRow(recordedAt: position.recordedAt),
            ],
          ],
        ),
      ),
    );
  }
}

// ── Small sub-widgets ─────────────────────────────────────────────────────

class _SpeedBadge extends StatelessWidget {
  final double speedKph;
  const _SpeedBadge({required this.speedKph});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color:        Colors.white.withAlpha(13),
        borderRadius: BorderRadius.circular(8),
        border:       Border.all(color: Colors.white12),
      ),
      child: Text(
        '${speedKph.toStringAsFixed(0)} km/h',
        style: const TextStyle(color: Colors.white70, fontSize: 12),
      ),
    );
  }
}

class _ConfidenceDot extends StatelessWidget {
  final bool isHistorical;
  const _ConfidenceDot({required this.isHistorical});

  @override
  Widget build(BuildContext context) {
    final color   = isHistorical ? const Color(0xFF22C55E) : const Color(0xFFF59E0B);
    final tooltip = isHistorical ? 'Learned from history' : 'Estimated via routing';

    return Tooltip(
      message: tooltip,
      child: Container(
        width:  10,
        height: 10,
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
        ),
      ),
    );
  }
}

class _StopProgressDots extends StatelessWidget {
  final int? stopsAway;
  const _StopProgressDots({this.stopsAway});

  @override
  Widget build(BuildContext context) {
    if (stopsAway == null) {
      return Text(
        '—',
        style: TextStyle(color: Colors.white.withAlpha(128), fontSize: 22),
      );
    }

    if (stopsAway == 0) {
      return const Text(
        'Arriving!',
        style: TextStyle(
          color:      Color(0xFF22C55E),
          fontSize:   14,
          fontWeight: FontWeight.bold,
        ),
      );
    }

    // Show up to 5 dots
    final dotsToShow = stopsAway!.clamp(1, 5);
    return Row(
      children: List.generate(dotsToShow, (i) {
        final isNext = i == 0;
        return Padding(
          padding: const EdgeInsets.only(left: 4),
          child: Container(
            width:  isNext ? 12 : 8,
            height: isNext ? 12 : 8,
            decoration: BoxDecoration(
              color: isNext
                  ? const Color(0xFF3B82F6)   // next stop = blue
                  : Colors.white.withAlpha(77), // remaining = grey
              shape: BoxShape.circle,
            ),
          ),
        );
      }),
    );
  }
}

class _LastSeenRow extends StatefulWidget {
  final DateTime recordedAt;
  const _LastSeenRow({required this.recordedAt});

  @override
  State<_LastSeenRow> createState() => _LastSeenRowState();
}

class _LastSeenRowState extends State<_LastSeenRow> {
  late Timer _timer;

  @override
  void initState() {
    super.initState();
    // Refresh the "X seconds ago" label every second
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  String get _label {
    final diff = DateTime.now().difference(widget.recordedAt.toLocal());
    if (diff.inSeconds < 60) return '${diff.inSeconds}s ago';
    if (diff.inMinutes < 60) return '${diff.inMinutes} min ago';
    return '${diff.inHours} hr ago';
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Icon(Icons.update, color: Colors.white38, size: 12),
        const SizedBox(width: 4),
        Text(
          'Last updated $_label',
          style: const TextStyle(color: Colors.white38, fontSize: 11),
        ),
      ],
    );
  }
}
