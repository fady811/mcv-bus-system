/// StatusChip — small coloured badge for trip/request/incident status.
///
/// Usage:
/// ```dart
/// StatusChip.tripStatus(TripStatus.inProgress)
/// StatusChip.requestStatus(RequestStatus.pending)
/// StatusChip.incidentSeverity(IncidentSeverity.high)
/// ```
library;

import 'package:flutter/material.dart';
import '../utils/enums.dart';

// ── Colour definitions ────────────────────────────────────────────────────

const _amber  = Color(0xFFF59E0B);
const _green  = Color(0xFF22C55E);
const _red    = Color(0xFFEF4444);
const _blue   = Color(0xFF3B82F6);
const _grey   = Color(0xFF6B7280);
const _purple = Color(0xFF8B5CF6);

class StatusChip extends StatelessWidget {
  final String _label;
  final Color  _color;

  // ── Private constructor ────────────────────────────────────────────────

  const StatusChip._({
    required String label,
    required Color  color,
    super.key,
  })  : _label = label,
        _color = color;

  // ── Named constructors ────────────────────────────────────────────────

  factory StatusChip.tripStatus(TripStatus status, {Key? key}) {
    final (label, color) = switch (status) {
      TripStatus.scheduled    => ('Scheduled',   _blue),
      TripStatus.inProgress   => ('In Progress', _green),
      TripStatus.completed    => ('Completed',   _grey),
      TripStatus.cancelled    => ('Cancelled',   _red),
      TripStatus.stale        => ('Stale',       _amber),
    };
    return StatusChip._(label: label, color: color, key: key);
  }

  factory StatusChip.requestStatus(RequestStatus status, {Key? key}) {
    final (label, color) = switch (status) {
      RequestStatus.pending   => ('Pending',  _amber),
      RequestStatus.approved  => ('Approved', _green),
      RequestStatus.rejected  => ('Rejected', _red),
      RequestStatus.cancelled => ('Cancelled', _grey),
    };
    return StatusChip._(label: label, color: color, key: key);
  }

  factory StatusChip.incidentSeverity(IncidentSeverity severity, {Key? key}) {
    final (label, color) = switch (severity) {
      IncidentSeverity.minor    => ('Minor',    _green),
      IncidentSeverity.low      => ('Low',      _blue),
      IncidentSeverity.moderate => ('Moderate', _amber),
      IncidentSeverity.high     => ('High',     _red),
      IncidentSeverity.critical => ('Critical', _purple),
    };
    return StatusChip._(label: label, color: color, key: key);
  }

  factory StatusChip.busStatus(BusStatus status, {Key? key}) {
    final (label, color) = switch (status) {
      BusStatus.available        => ('Available',    _green),
      BusStatus.onTrip           => ('On Trip',      _blue),
      BusStatus.underMaintenance => ('Maintenance',  _amber),
      BusStatus.retired          => ('Retired',      _grey),
    };
    return StatusChip._(label: label, color: color, key: key);
  }

  // ── Build ─────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color:        _color.withAlpha(38),
        borderRadius: BorderRadius.circular(6),
        border:       Border.all(color: _color.withAlpha(77)),
      ),
      child: Text(
        _label,
        style: TextStyle(
          color:      _color,
          fontSize:   11,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.3,
        ),
      ),
    );
  }
}
