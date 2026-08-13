/// TripStartScreen — Phase 7: driver's pre-departure screen.
///
/// Shows the trip's route/bus/schedule, a countdown if departure is still
/// in the future, and a big Start Trip button. Calling start on a trip
/// that's already InProgress is safe — the backend returns 409
/// TRIP_ALREADY_STARTED and this screen treats that as success (navigates
/// straight to Active Trip), matching the documented idempotent contract.
library;

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../models/trip.dart';
import '../../store/driver_active_trip_provider.dart';
import '../../store/trip_provider.dart' show tripsApiProvider;
import '../../utils/result.dart';

const _amber   = Color(0xFFF59E0B);
const _bg      = Color(0xFF0D1117);
const _surface = Color(0xFF161B22);

class TripStartScreen extends ConsumerStatefulWidget {
  final int tripId;
  const TripStartScreen({super.key, required this.tripId});

  @override
  ConsumerState<TripStartScreen> createState() => _TripStartScreenState();
}

class _TripStartScreenState extends ConsumerState<TripStartScreen> {
  // 1. State
  TripDetailDto? _trip;
  bool           _isLoading = true;
  String?        _loadError;
  Timer?         _countdownTicker;

  // 2. Lifecycle

  @override
  void initState() {
    super.initState();
    _load();
    // Repaints the countdown once a second — cheap, this screen is small.
    _countdownTicker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _countdownTicker?.cancel();
    super.dispose();
  }

  // 3. Data methods

  Future<void> _load() async {
    setState(() { _isLoading = true; _loadError = null; });
    try {
      final trip = await ref.read(tripsApiProvider).getTripDetail(widget.tripId);
      if (!mounted) return;
      setState(() { _trip = trip; _isLoading = false; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _isLoading = false; _loadError = 'Could not load this trip.'; });
    }
  }

  Future<void> _onStartPressed() async {
    HapticFeedback.mediumImpact();
    final result = await ref.read(driverActiveTripProvider.notifier).startTrip(widget.tripId);

    if (!mounted) return;

    switch (result) {
      case Success():
        context.go('/driver/active-trip', extra: widget.tripId);

      case Failure(:final code, :final message):
        if (code == 'TRIP_ALREADY_STARTED') {
          // Idempotent — attach the lifecycle machinery (heartbeat/position/
          // SignalR) without a fresh TripStartedDto and go straight there.
          await ref.read(driverActiveTripProvider.notifier).attachToAlreadyStartedTrip(widget.tripId);
          if (!mounted) return;
          context.go('/driver/active-trip', extra: widget.tripId);
        } else {
          HapticFeedback.heavyImpact();
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(message),
              backgroundColor: Colors.red,
              behavior: SnackBarBehavior.floating,
              action: SnackBarAction(
                label:    'Retry',
                textColor: Colors.white,
                onPressed: _onStartPressed,
              ),
            ),
          );
        }
    }
  }

  // 4. Build

  @override
  Widget build(BuildContext context) {
    final activeState = ref.watch(driverActiveTripProvider);

    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        backgroundColor: _surface,
        title: const Text('Start Trip', style: TextStyle(color: Colors.white)),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: _amber, strokeWidth: 2))
          : _loadError != null
              ? _buildError(_loadError!)
              : _buildContent(_trip!, activeState),
    );
  }

  Widget _buildError(String error) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, color: Colors.red, size: 48),
            const SizedBox(height: 12),
            Text(error, style: const TextStyle(color: Colors.white54), textAlign: TextAlign.center),
            const SizedBox(height: 20),
            FilledButton.icon(onPressed: _load, icon: const Icon(Icons.refresh), label: const Text('Retry')),
          ],
        ),
      ),
    );
  }

  Widget _buildContent(TripDetailDto trip, DriverActiveTripState activeState) {
    final now       = DateTime.now();
    final departure = trip.scheduledStart;
    final remaining = departure.difference(now);
    final isFuture  = remaining > Duration.zero;

    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        children: [
          // Trip info card
          Container(
            width:      double.infinity,
            padding:    const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color:        Colors.white.withAlpha(8),
              borderRadius: BorderRadius.circular(16),
              border:       Border.all(color: Colors.white.withAlpha(15)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  trip.routeName,
                  style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 12),
                _infoRow(Icons.directions_car_outlined, trip.busPlate),
                _infoRow(Icons.schedule_outlined,
                    'Scheduled ${_formatTime(departure)}'),
              ],
            ),
          ),

          const SizedBox(height: 28),

          // Countdown
          if (isFuture)
            Column(
              children: [
                const Text('Departs in', style: TextStyle(color: Colors.white54, fontSize: 13)),
                const SizedBox(height: 4),
                Text(
                  _formatCountdown(remaining),
                  style: const TextStyle(
                    color:      _amber,
                    fontSize:   32,
                    fontWeight: FontWeight.bold,
                    fontFamily: 'monospace',
                  ),
                ),
              ],
            ),

          const Spacer(),

          if (activeState.startError != null) ...[
            Text(activeState.startError!, style: const TextStyle(color: Colors.red, fontSize: 13), textAlign: TextAlign.center),
            const SizedBox(height: 12),
          ],

          // Start Trip button — large, centered, ripple via InkWell/Material default
          Material(
            color: _amber,
            shape: const CircleBorder(),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap:        activeState.isStarting ? null : _onStartPressed,
              child: SizedBox(
                width:  140,
                height: 140,
                child: Center(
                  child: activeState.isStarting
                      ? const CircularProgressIndicator(color: Colors.black, strokeWidth: 3)
                      : const Icon(Icons.play_arrow_rounded, color: Colors.black, size: 64),
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text('Start Trip', style: TextStyle(color: Colors.white70, fontSize: 15, fontWeight: FontWeight.w600)),

          const SizedBox(height: 40),
        ],
      ),
    );
  }

  Widget _infoRow(IconData icon, String text) {
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        children: [
          Icon(icon, size: 15, color: Colors.white38),
          const SizedBox(width: 8),
          Text(text, style: const TextStyle(color: Colors.white70, fontSize: 13)),
        ],
      ),
    );
  }

  String _formatTime(DateTime dt) =>
      '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';

  String _formatCountdown(Duration d) {
    final h = d.inHours;
    final m = d.inMinutes.remainder(60);
    final s = d.inSeconds.remainder(60);
    if (h > 0) return '${h}h ${m.toString().padLeft(2, '0')}m';
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }
}
