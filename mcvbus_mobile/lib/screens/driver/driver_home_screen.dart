/// DriverHomeScreen — Phase 6: My Schedule.
///
/// Today's trips as a timeline. The current (InProgress) or next (nearest
/// Scheduled) trip is highlighted with an amber left border. Tapping any
/// card navigates to the Trip Start screen (Phase 7 — placeholder for now).
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../models/trip.dart';
import '../../store/auth_provider.dart';
import '../../store/driver_schedule_provider.dart';
import '../../store/notification_provider.dart';
import '../../widgets/status_chip.dart';

// ── Constants ─────────────────────────────────────────────────────────────

const _amber = Color(0xFFF59E0B);
const _bg    = Color(0xFF0D1117);
const _surface = Color(0xFF161B22);

// ── Screen ────────────────────────────────────────────────────────────────

class DriverHomeScreen extends ConsumerWidget {
  const DriverHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user         = ref.watch(authProvider).user;
    final state        = ref.watch(driverScheduleProvider);
    final unreadCount  = ref.watch(notificationProvider.select((s) => s.unreadCount));

    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        backgroundColor: _surface,
        title: const Text('My Schedule', style: TextStyle(color: Colors.white)),
        actions: [
          IconButton(
            icon: Badge(
              isLabelVisible: unreadCount > 0,
              label: Text(unreadCount > 99 ? '99+' : '$unreadCount', style: const TextStyle(fontSize: 10)),
              child: const Icon(Icons.notifications_outlined, color: Colors.white),
            ),
            tooltip:   'Notifications',
            onPressed: () {
              HapticFeedback.selectionClick();
              context.go('/driver/notifications');
            },
          ),
          IconButton(
            icon:      const Icon(Icons.person_outline, color: Colors.white),
            tooltip:   'Profile & Settings',
            onPressed: () => context.go('/driver/profile'),
          ),
        ],
      ),
      body: state.isLoading
          ? const Center(child: CircularProgressIndicator(color: _amber, strokeWidth: 2))
          : state.error != null
              ? _buildError(ref, state.error!)
              : _buildSchedule(context, ref, user?.fullName, state),
      floatingActionButton: state.highlightedTrip != null
          ? FloatingActionButton.extended(
              heroTag:   'driverStartTripFab',
              onPressed: () {
                HapticFeedback.lightImpact();
                context.go('/driver/trip-start', extra: state.highlightedTrip!.tripId);
              },
              backgroundColor: _amber,
              foregroundColor: Colors.black,
              icon:  const Icon(Icons.play_arrow_rounded),
              label: const Text('Start Trip'),
            )
          : null,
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
            Text(error, style: const TextStyle(color: Colors.white54), textAlign: TextAlign.center),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: ref.read(driverScheduleProvider.notifier).loadSchedule,
              icon:      const Icon(Icons.refresh),
              label:     const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSchedule(
    BuildContext context,
    WidgetRef ref,
    String? driverName,
    DriverScheduleState state,
  ) {
    if (state.trips.isEmpty) {
      return RefreshIndicator(
        color:    _amber,
        onRefresh: ref.read(driverScheduleProvider.notifier).loadSchedule,
        child: ListView(
          children: [
            SizedBox(
              height: MediaQuery.of(context).size.height * 0.6,
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.event_available_outlined, size: 56, color: Colors.white12),
                    const SizedBox(height: 12),
                    Text(
                      'No trips scheduled today, ${driverName ?? ''}',
                      style:     const TextStyle(color: Colors.white38, fontSize: 15),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      );
    }

    final highlightedId = state.highlightedTrip?.tripId;

    return RefreshIndicator(
      color:    _amber,
      onRefresh: ref.read(driverScheduleProvider.notifier).loadSchedule,
      child: ListView.separated(
        padding:   const EdgeInsets.fromLTRB(16, 16, 16, 100),
        itemCount: state.trips.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (ctx, i) {
          final trip = state.trips[i];
          return _ScheduleCard(
            trip:        trip,
            highlighted: trip.tripId == highlightedId,
            onTap:       () {
              HapticFeedback.selectionClick();
              context.go('/driver/trip-start', extra: trip.tripId);
            },
          );
        },
      ),
    );
  }
}

// ── Schedule Card ─────────────────────────────────────────────────────────

class _ScheduleCard extends StatelessWidget {
  final TripSummaryDto trip;
  final bool            highlighted;
  final VoidCallback    onTap;

  const _ScheduleCard({
    required this.trip,
    required this.highlighted,
    required this.onTap,
  });

  String _formatTime(DateTime dt) =>
      '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    // A BoxDecoration's borderRadius requires a uniform border color, so the
    // amber "highlighted" accent can't be one side of the card's own border
    // (Border.top/right/bottom are white12) — it's a separate rounded strip
    // laid out next to the card instead.
    final card = InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap:        onTap,
      child: Container(
        padding:    const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color:        Colors.white.withAlpha(8),
          borderRadius: BorderRadius.circular(12),
          border:       Border.all(color: Colors.white.withAlpha(15)),
        ),
        child: Row(
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _formatTime(trip.scheduledStart),
                  style: const TextStyle(
                    color:      Colors.white,
                    fontSize:   18,
                    fontWeight: FontWeight.bold,
                    fontFamily: 'monospace',
                  ),
                ),
                const SizedBox(height: 2),
                StatusChip.tripStatus(trip.status),
              ],
            ),
            const SizedBox(width: 16),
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
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      const Icon(Icons.directions_car_outlined, size: 13, color: Colors.white38),
                      const SizedBox(width: 4),
                      Text(trip.busPlate, style: const TextStyle(color: Colors.white54, fontSize: 12)),
                    ],
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: Colors.white24),
          ],
        ),
      ),
    );

    if (!highlighted) return card;

    // IntrinsicHeight sizes this Row to its content instead of stretching —
    // inside ListView.separated the vertical constraint is unbounded, and
    // CrossAxisAlignment.stretch on an unbounded axis throws.
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            width: 4,
            decoration: const BoxDecoration(
              color:        _amber,
              borderRadius: BorderRadius.horizontal(left: Radius.circular(2)),
            ),
          ),
          const SizedBox(width: 6),
          Expanded(child: card),
        ],
      ),
    );
  }
}
