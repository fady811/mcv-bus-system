/// TripDetailScreen — trip detail + stop arrival timeline + rating (Phase 5).
///
/// Reached from HistoryScreen. Loads GET /trips/{id} and GET /trips/{id}/arrivals
/// in parallel. Arrivals is a backend Phase 7 endpoint — until it ships this
/// always renders the "not yet available" empty state (see TripsApi.getArrivals).
library;

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../models/trip.dart';
import '../../store/trip_provider.dart' show tripsApiProvider;
import '../../utils/enums.dart';
import '../../widgets/rating_stars.dart';
import '../../widgets/status_chip.dart';

// ── Constants ─────────────────────────────────────────────────────────────

const _amber = Color(0xFFF59E0B);
const _green = Color(0xFF22C55E);
const _grey  = Color(0xFF6B7280);
const _bg    = Color(0xFF0D1117);
const _surface = Color(0xFF161B22);

// ── Screen ────────────────────────────────────────────────────────────────

class TripDetailScreen extends ConsumerStatefulWidget {
  final int tripId;
  const TripDetailScreen({super.key, required this.tripId});

  @override
  ConsumerState<TripDetailScreen> createState() => _TripDetailScreenState();
}

class _TripDetailScreenState extends ConsumerState<TripDetailScreen> {
  // 1. State
  TripDetailDto?      _trip;
  List<StopArrivalDto> _arrivals = [];
  bool                 _isLoading = true;
  String?              _error;

  // 2. Lifecycle

  @override
  void initState() {
    super.initState();
    _load();
  }

  // 3. Data methods

  Future<void> _load() async {
    setState(() {
      _isLoading = true;
      _error     = null;
    });

    final api = ref.read(tripsApiProvider);
    try {
      final results = await Future.wait([
        api.getTripDetail(widget.tripId),
        api.getArrivals(widget.tripId),
      ]);
      if (!mounted) return;
      setState(() {
        _trip      = results[0] as TripDetailDto;
        _arrivals  = results[1] as List<StopArrivalDto>;
        _isLoading = false;
      });
    } on DioException catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _error = e.response?.statusCode == 404
            ? 'Trip not found'
            : (e.response?.data is Map ? e.response!.data['title'] as String? : null) ??
                'Something went wrong. Please try again.';
      });
    }
  }

  Future<void> _openRateSheet() async {
    final trip = _trip;
    if (trip == null) return;

    final result = await showModalBottomSheet<bool>(
      context:          context,
      backgroundColor:  Colors.transparent,
      isScrollControlled: true,
      builder: (_) => _RateTripSheet(tripId: trip.tripId),
    );

    if (result == true && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content:  Text('Thanks for rating your trip!'),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  // 4. Build

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        backgroundColor: _surface,
        title: const Text('Trip Detail', style: TextStyle(color: Colors.white)),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: _amber, strokeWidth: 2))
          : _error != null
              ? _buildError(_error!)
              : _buildContent(_trip!),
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

  Widget _buildContent(TripDetailDto trip) {
    return RefreshIndicator(
      color:     _amber,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          _buildInfoCard(trip),
          const SizedBox(height: 20),
          const Text(
            'Stop Timeline',
            style: TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 10),
          _buildTimeline(),
          if (trip.status == TripStatus.completed) ...[
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _openRateSheet,
                icon:      const Icon(Icons.star_outline),
                label:     const Text('Rate This Trip'),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildInfoCard(TripDetailDto trip) {
    final delay = trip.delayMinutes;
    return Container(
      padding:    const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color:        Colors.white.withAlpha(8),
        borderRadius: BorderRadius.circular(14),
        border:       Border.all(color: Colors.white.withAlpha(15)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  trip.routeName,
                  style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                ),
              ),
              StatusChip.tripStatus(trip.status),
            ],
          ),
          const SizedBox(height: 14),
          _infoRow(Icons.directions_car_outlined, trip.busPlate),
          _infoRow(Icons.person_outline, trip.driverName),
          _infoRow(Icons.calendar_today_outlined, trip.tripDate),
          _infoRow(
            Icons.schedule_outlined,
            'Scheduled ${_formatTime(trip.scheduledStart)}'
            '${trip.actualStart != null ? ' · Started ${_formatTime(trip.actualStart!)}' : ''}',
          ),
          if (delay != null)
            _infoRow(
              Icons.timelapse_outlined,
              delay <= 0
                  ? (delay == 0 ? 'On time' : '${-delay} min early')
                  : '$delay min late',
              color: delay <= 0 ? _green : Colors.red,
            ),
        ],
      ),
    );
  }

  Widget _infoRow(IconData icon, String text, {Color? color}) {
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        children: [
          Icon(icon, size: 15, color: color ?? Colors.white38),
          const SizedBox(width: 8),
          Expanded(
            child: Text(text, style: TextStyle(color: color ?? Colors.white70, fontSize: 13)),
          ),
        ],
      ),
    );
  }

  Widget _buildTimeline() {
    if (_arrivals.isEmpty) {
      // Backend Phase 7 (IGeofenceService / TripStopArrival) is not built yet —
      // TripsApi.getArrivals() already swallows the 404 into an empty list.
      return Container(
        padding:    const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color:        Colors.white.withAlpha(5),
          borderRadius: BorderRadius.circular(12),
        ),
        child: const Center(
          child: Text(
            'Arrival data not yet available.',
            style: TextStyle(color: Colors.white38, fontSize: 13),
          ),
        ),
      );
    }

    return Column(
      children: _arrivals.map((stop) {
        final isLast = stop == _arrivals.last;
        final color  = stop.hasArrived ? _amber : _grey;
        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Column(
                children: [
                  Icon(
                    stop.hasArrived ? Icons.check_circle : Icons.circle_outlined,
                    color: color,
                    size:  18,
                  ),
                  if (!isLast) Expanded(child: Container(width: 2, color: Colors.white12)),
                ],
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(stop.stopName, style: const TextStyle(color: Colors.white, fontSize: 14)),
                      Text(
                        stop.hasArrived
                            ? 'Arrived ${_formatTime(stop.arrivedAt!)}'
                            : 'Not reached yet',
                        style: const TextStyle(color: Colors.white38, fontSize: 12),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }

  String _formatTime(DateTime dt) =>
      '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
}

// ── Rate Trip bottom sheet ───────────────────────────────────────────────

class _RateTripSheet extends ConsumerStatefulWidget {
  final int tripId;
  const _RateTripSheet({required this.tripId});

  @override
  ConsumerState<_RateTripSheet> createState() => _RateTripSheetState();
}

class _RateTripSheetState extends ConsumerState<_RateTripSheet> {
  final _commentController = TextEditingController();
  int    _tripRating   = 0;
  int    _driverRating = 0;
  bool   _isSubmitting = false;
  String? _error;

  @override
  void dispose() {
    _commentController.dispose();
    super.dispose();
  }

  bool get _canSubmit => _tripRating > 0 && _driverRating > 0 && !_isSubmitting;

  Future<void> _submit() async {
    setState(() {
      _isSubmitting = true;
      _error        = null;
    });

    final api = ref.read(tripsApiProvider);
    try {
      await api.submitRating(
        widget.tripId,
        SubmitRatingBody(
          tripRating:   _tripRating,
          driverRating: _driverRating,
          comment:      _commentController.text.trim(),
        ),
      );
      if (mounted) Navigator.of(context).pop(true);
    } on DioException catch (e) {
      final code = e.response?.data is Map ? e.response!.data['code'] as String? : null;

      // ALREADY_RATED — the standard says dismiss silently (likely a double-tap).
      if (code == 'ALREADY_RATED') {
        if (mounted) Navigator.of(context).pop(false);
        return;
      }

      final title = e.response?.data is Map ? e.response!.data['title'] as String? : null;
      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
        _error = title ?? 'Something went wrong. Please try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Container(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
        decoration: const BoxDecoration(
          color: _surface,
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40, height: 4,
                decoration: BoxDecoration(color: Colors.white24, borderRadius: BorderRadius.circular(2)),
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'Rate This Trip',
              style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),

            _ratingRow('Rate the trip', _tripRating, (v) => setState(() => _tripRating = v)),
            const SizedBox(height: 16),
            _ratingRow('Rate the driver', _driverRating, (v) => setState(() => _driverRating = v)),
            const SizedBox(height: 20),

            TextField(
              controller: _commentController,
              maxLength:  500,
              maxLines:   3,
              style:      const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                labelText: 'Comment (optional)',
              ),
            ),

            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(_error!, style: const TextStyle(color: Colors.red, fontSize: 13)),
            ],

            const SizedBox(height: 12),
            FilledButton(
              onPressed: _canSubmit ? _submit : null,
              child: _isSubmitting
                  ? const SizedBox(
                      width: 20, height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                    )
                  : const Text('Submit'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _ratingRow(String label, int value, ValueChanged<int> onChanged) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Text(label, style: const TextStyle(color: Colors.white70, fontSize: 13)),
        const SizedBox(height: 6),
        RatingStars(value: value, onChanged: onChanged),
      ],
    );
  }
}
