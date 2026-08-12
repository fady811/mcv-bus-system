/// HistoryScreen — employee's ride history (Phase 5).
///
/// Chronological list of trips on the employee's route(s), newest first.
/// Tap a row to see the stop timeline and rate the trip.
library;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../models/trip.dart';
import '../../store/trip_history_provider.dart';
import '../../widgets/status_chip.dart';
import 'trip_detail_screen.dart';

// ── Constants ─────────────────────────────────────────────────────────────

const _amber = Color(0xFFF59E0B);
const _green = Color(0xFF22C55E);
const _red   = Color(0xFFEF4444);

// ── Screen ────────────────────────────────────────────────────────────────

class HistoryScreen extends ConsumerWidget {
  const HistoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(tripHistoryProvider);

    return Scaffold(
      backgroundColor: const Color(0xFF0D1117),
      body: state.isLoading
          ? const Center(
              child: CircularProgressIndicator(color: _amber, strokeWidth: 2),
            )
          : state.error != null
              ? _buildError(ref, state.error!)
              : _buildList(context, ref, state.trips),
    );
  }

  Widget _buildError(WidgetRef ref, String error) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, color: Colors.red, size: 48),
            const SizedBox(height: 12),
            Text(
              error,
              style:     const TextStyle(color: Colors.white54),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: ref.read(tripHistoryProvider.notifier).loadHistory,
              icon:      const Icon(Icons.refresh),
              label:     const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildList(BuildContext context, WidgetRef ref, List<TripSummaryDto> trips) {
    if (trips.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: const [
            Icon(Icons.directions_bus_outlined, size: 56, color: Colors.white12),
            SizedBox(height: 12),
            Text(
              'No trips yet',
              style: TextStyle(color: Colors.white38, fontSize: 15),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color:    _amber,
      onRefresh: ref.read(tripHistoryProvider.notifier).loadHistory,
      child: ListView.separated(
        padding:   const EdgeInsets.fromLTRB(16, 16, 16, 24),
        itemCount: trips.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (ctx, i) => _TripCard(
          trip:    trips[i],
          onTap:   () => Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => TripDetailScreen(tripId: trips[i].tripId),
            ),
          ),
        ),
      ),
    );
  }
}

// ── Trip Card ─────────────────────────────────────────────────────────────

class _TripCard extends StatelessWidget {
  final TripSummaryDto trip;
  final VoidCallback    onTap;

  const _TripCard({required this.trip, required this.onTap});

  String _formatDate(String ymd) {
    final parts = ymd.split('-');
    if (parts.length != 3) return ymd;
    return '${parts[2]}/${parts[1]}/${parts[0]}';
  }

  // Delay label: green "On time"/"Early", red "N min late".
  ({String label, Color color}) _delayMeta(int? minutes) {
    if (minutes == null) return (label: '—', color: Colors.white38);
    if (minutes <= 0) {
      return (
        label: minutes == 0 ? 'On time' : '${-minutes}m early',
        color: _green,
      );
    }
    return (label: '${minutes}m late', color: _red);
  }

  @override
  Widget build(BuildContext context) {
    final delay = _delayMeta(trip.delayMinutes);

    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap:        onTap,
      child: Container(
        padding:    const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color:        Colors.white.withAlpha(8),
          borderRadius: BorderRadius.circular(12),
          border:       Border.all(color: Colors.white.withAlpha(15)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width:  38,
                  height: 38,
                  decoration: BoxDecoration(
                    color:        _amber.withAlpha(25),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(Icons.directions_bus, color: _amber, size: 20),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        trip.routeName,
                        style: const TextStyle(
                          color:      Colors.white,
                          fontSize:   15,
                          fontWeight: FontWeight.w600,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        _formatDate(trip.tripDate),
                        style: const TextStyle(color: Colors.white54, fontSize: 12),
                      ),
                    ],
                  ),
                ),
                StatusChip.tripStatus(trip.status),
              ],
            ),
            const SizedBox(height: 10),
            const Divider(color: Colors.white10, height: 1),
            const SizedBox(height: 10),
            Row(
              children: [
                const Icon(Icons.directions_car_outlined, size: 13, color: Colors.white38),
                const SizedBox(width: 4),
                Text(trip.busPlate, style: const TextStyle(color: Colors.white54, fontSize: 12)),
                const SizedBox(width: 14),
                const Icon(Icons.person_outline, size: 13, color: Colors.white38),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    trip.driverName,
                    style:    const TextStyle(color: Colors.white54, fontSize: 12),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                Text(
                  delay.label,
                  style: TextStyle(color: delay.color, fontSize: 12, fontWeight: FontWeight.w600),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
