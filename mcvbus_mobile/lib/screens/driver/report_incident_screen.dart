/// ReportIncidentScreen — Phase 9: Driver reports an incident mid-trip.
///
/// Layout:
///   • 2×2 grid of incident-type cards (Breakdown / Accident / Traffic / Other)
///   • 4-step severity selector (Low → Medium → High → Critical)
///   • Optional description text field (max 1000 chars)
///   • "Location attached automatically" note with current coordinates
///   • Submit button → POST /trips/{tripId}/incidents
///
/// Offline guard: if the device has no connectivity (detected by
/// [locationUploadProvider.isOnline] falling false) the submit button is
/// replaced with an error message — incidents require a live connection.
library;

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:geolocator/geolocator.dart';
import '../../store/incident_provider.dart';
import '../../store/location_upload_provider.dart';
import '../../utils/enums.dart';
import '../../utils/result.dart';
import '../../widgets/glass_card.dart';

// ── Constants ─────────────────────────────────────────────────────────────

const _bg    = Color(0xFF0D1117);
const _amber = Color(0xFFF59E0B);

// ── Screen ────────────────────────────────────────────────────────────────

class ReportIncidentScreen extends ConsumerStatefulWidget {
  final int tripId;
  const ReportIncidentScreen({super.key, required this.tripId});

  @override
  ConsumerState<ReportIncidentScreen> createState() => _ReportIncidentScreenState();
}

class _ReportIncidentScreenState extends ConsumerState<ReportIncidentScreen> {
  final _descController = TextEditingController();
  Position? _position;

  @override
  void initState() {
    super.initState();
    _fetchPosition();
    // Reset the form whenever the screen mounts so stale state from a
    // previous report attempt doesn't bleed through.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(incidentProvider.notifier).reset();
    });
  }

  @override
  void dispose() {
    _descController.dispose();
    super.dispose();
  }

  Future<void> _fetchPosition() async {
    try {
      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) return;
      if (!await Geolocator.isLocationServiceEnabled()) return;

      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      ).timeout(const Duration(seconds: 5));

      if (mounted) setState(() => _position = pos);
    } catch (_) {
      // Non-fatal — the server falls back to last known trip location
    }
  }

  Future<void> _submit() async {
    final notifier = ref.read(incidentProvider.notifier);
    notifier.setDescription(_descController.text);

    final result = await notifier.submit(widget.tripId);

    if (!mounted) return;

    switch (result) {
      case Success():
        HapticFeedback.mediumImpact();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Incident reported — admin notified'),
            backgroundColor: Colors.green,
            behavior: SnackBarBehavior.floating,
          ),
        );
        context.go('/driver/active-trip', extra: widget.tripId);

      case Failure(:final code):
        HapticFeedback.heavyImpact();
        if (code == 'CONFLICT') {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('An identical open incident already exists on this trip'),
              backgroundColor: Colors.orange,
              behavior: SnackBarBehavior.floating,
            ),
          );
        }
        // errorMessage is already set in state — shown below the submit button
    }
  }

  @override
  Widget build(BuildContext context) {
    final formState  = ref.watch(incidentProvider);
    final isOnline   = ref.watch(locationUploadProvider).isOnline;

    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        title: const Text('Report Incident'),
        backgroundColor: const Color(0xFF161B22),
        leading: BackButton(onPressed: () => context.go('/driver/active-trip', extra: widget.tripId)),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ── Incident type grid ────────────────────────────────────
              const Text(
                'What happened?',
                style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 12),
              _TypeGrid(
                selected: formState.selectedType,
                onSelected: (type) {
                  HapticFeedback.selectionClick();
                  ref.read(incidentProvider.notifier).selectType(type);
                },
              ),

              const SizedBox(height: 24),

              // ── Severity ──────────────────────────────────────────────
              const Text(
                'Severity',
                style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 12),
              _SeveritySelector(
                value:     formState.severity,
                onChanged: (v) {
                  HapticFeedback.selectionClick();
                  ref.read(incidentProvider.notifier).setSeverity(v);
                },
              ),

              const SizedBox(height: 24),

              // ── Description ───────────────────────────────────────────
              const Text(
                'Description (optional)',
                style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              TextField(
                controller:  _descController,
                maxLength:   1000,
                maxLines:    4,
                style:       const TextStyle(color: Colors.white),
                decoration: const InputDecoration(
                  hintText: 'Add details about the incident…',
                  counterStyle: TextStyle(color: Colors.white38),
                ),
                onChanged: ref.read(incidentProvider.notifier).setDescription,
              ),

              const SizedBox(height: 16),

              // ── Location note ─────────────────────────────────────────
              _LocationNote(position: _position),

              const SizedBox(height: 24),

              // ── Offline guard ─────────────────────────────────────────
              if (!isOnline) ...[
                GlassCard(
                  child: Row(
                    children: [
                      const Icon(Icons.cloud_off_rounded, color: Colors.red, size: 18),
                      const SizedBox(width: 10),
                      const Expanded(
                        child: Text(
                          'Internet connection required to report incidents.',
                          style: TextStyle(color: Colors.red, fontSize: 13),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],

              // ── Error message ─────────────────────────────────────────
              if (formState.errorMessage != null) ...[
                Text(
                  formState.errorMessage!,
                  style: const TextStyle(color: Colors.red, fontSize: 13),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
              ],

              // ── Submit ────────────────────────────────────────────────
              FilledButton.icon(
                onPressed: (formState.canSubmit && isOnline) ? _submit : null,
                icon:  formState.isSubmitting
                    ? const SizedBox(
                        width: 18, height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                      )
                    : const Icon(Icons.warning_amber_rounded),
                label: Text(formState.isSubmitting ? 'Reporting…' : 'Report Incident'),
                style: FilledButton.styleFrom(
                  backgroundColor: Colors.red,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  disabledBackgroundColor: Colors.red.withAlpha(77),
                  disabledForegroundColor: Colors.white38,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── 2×2 incident type grid ────────────────────────────────────────────────

class _TypeGrid extends StatelessWidget {
  final IncidentType? selected;
  final void Function(IncidentType) onSelected;

  const _TypeGrid({required this.selected, required this.onSelected});

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap:     true,
      physics:        const NeverScrollableScrollPhysics(),
      mainAxisSpacing:  10,
      crossAxisSpacing: 10,
      childAspectRatio: 1.35,
      children: IncidentType.values.map((type) {
        final isSelected = selected == type;
        return _TypeCard(
          type:       type,
          isSelected: isSelected,
          onTap:      () => onSelected(type),
        );
      }).toList(),
    );
  }
}

class _TypeCard extends StatelessWidget {
  final IncidentType type;
  final bool         isSelected;
  final VoidCallback onTap;

  const _TypeCard({
    required this.type,
    required this.isSelected,
    required this.onTap,
  });

  (IconData, Color, String) get _meta => switch (type) {
    IncidentType.breakdown => (Icons.build_circle_outlined,  Colors.red,          'Breakdown'),
    IncidentType.accident  => (Icons.car_crash_outlined,     const Color(0xFF8B0000), 'Accident'),
    IncidentType.traffic   => (Icons.traffic_outlined,       Colors.orange,       'Heavy Traffic'),
    IncidentType.other     => (Icons.help_outline_rounded,   _amber,              'Other'),
  };

  @override
  Widget build(BuildContext context) {
    final (icon, color, label) = _meta;

    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color:        isSelected ? color.withAlpha(51) : Colors.white.withAlpha(10),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color:     isSelected ? color : Colors.white.withAlpha(26),
            width:     isSelected ? 2 : 1,
          ),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: isSelected ? color : Colors.white54, size: 28),
            const SizedBox(height: 8),
            Text(
              label,
              style: TextStyle(
                color:      isSelected ? color : Colors.white70,
                fontSize:   13,
                fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

// ── Severity selector ─────────────────────────────────────────────────────

class _SeveritySelector extends StatelessWidget {
  final int   value;    // 1–4
  final void Function(int) onChanged;

  const _SeveritySelector({required this.value, required this.onChanged});

  static const _levels = [
    (1, 'Low',      Colors.green),
    (2, 'Medium',   Colors.amber),
    (3, 'High',     Colors.orange),
    (4, 'Critical', Colors.red),
  ];

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          children: _levels.map((l) {
            final (v, label, color) = l;
            final isSelected = value == v;
            return Expanded(
              child: GestureDetector(
                onTap: () => onChanged(v),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  margin: const EdgeInsets.symmetric(horizontal: 3),
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  decoration: BoxDecoration(
                    color:        isSelected ? color.withAlpha(51) : Colors.white.withAlpha(10),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: isSelected ? color : Colors.white.withAlpha(20),
                      width: isSelected ? 2 : 1,
                    ),
                  ),
                  child: Text(
                    label,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color:      isSelected ? color : Colors.white38,
                      fontSize:   12,
                      fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                    ),
                  ),
                ),
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 8),
        // Colour gradient bar for visual reference
        ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: LinearProgressIndicator(
            value:           value / 4,
            minHeight:       4,
            backgroundColor: Colors.white12,
            valueColor: AlwaysStoppedAnimation<Color>(
              switch (value) {
                1 => Colors.green,
                2 => Colors.amber,
                3 => Colors.orange,
                _ => Colors.red,
              },
            ),
          ),
        ),
      ],
    );
  }
}

// ── Location note ─────────────────────────────────────────────────────────

class _LocationNote extends StatelessWidget {
  final Position? position;
  const _LocationNote({required this.position});

  @override
  Widget build(BuildContext context) {
    final hasPos = position != null;
    final label  = hasPos
        ? 'Location attached: '
          '${position!.latitude.toStringAsFixed(5)}, '
          '${position!.longitude.toStringAsFixed(5)}'
        : 'Fetching location… (backend will use last known trip position)';

    return Row(
      children: [
        Icon(
          hasPos ? Icons.location_on : Icons.location_searching,
          color: hasPos ? Colors.green : Colors.white38,
          size: 14,
        ),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            label,
            style: TextStyle(
              color:    hasPos ? Colors.white54 : Colors.white38,
              fontSize: 11,
            ),
          ),
        ),
      ],
    );
  }
}
