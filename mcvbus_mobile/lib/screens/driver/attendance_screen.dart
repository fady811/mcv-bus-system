/// AttendanceScreen — Phase 7B: mark passenger attendance for a trip.
///
/// Reached from Active Trip's "Passengers" button. Local screen state only
/// (not a shared provider) — nothing else in the app needs this list.
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../models/trip.dart';
import '../../store/trip_provider.dart' show tripsApiProvider;
import '../../utils/enums.dart';

const _amber   = Color(0xFFF59E0B);
const _green   = Color(0xFF22C55E);
const _red     = Color(0xFFEF4444);
const _blue    = Color(0xFF3B82F6);
const _bg      = Color(0xFF0D1117);
const _surface = Color(0xFF161B22);

class AttendanceScreen extends ConsumerStatefulWidget {
  final int tripId;
  const AttendanceScreen({super.key, required this.tripId});

  @override
  ConsumerState<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends ConsumerState<AttendanceScreen> {
  // 1. State
  List<AttendanceRecordDto>       _records = [];
  final Map<int, AttendanceStatus> _changes = {}; // userId -> new status, only what changed
  bool    _isLoading = true;
  bool    _isSaving  = false;
  String? _error;

  bool get _hasChanges => _changes.isNotEmpty;

  // 2. Lifecycle

  @override
  void initState() {
    super.initState();
    _load();
  }

  // 3. Data methods

  Future<void> _load() async {
    setState(() { _isLoading = true; _error = null; });
    try {
      final records = await ref.read(tripsApiProvider).getAttendance(widget.tripId);
      if (!mounted) return;
      setState(() {
        _records   = records;
        _changes.clear();
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() { _isLoading = false; _error = 'Could not load the passenger list.'; });
    }
  }

  void _setStatus(int userId, AttendanceStatus status, {bool haptic = true}) {
    final idx = _records.indexWhere((r) => r.userId == userId);
    if (idx == -1) return;
    if (_records[idx].status == status) return; // no-op, skip the buzz
    if (haptic) HapticFeedback.selectionClick();
    setState(() {
      _records[idx] = _records[idx].copyWith(status: status);
      _changes[userId] = status;
    });
  }

  /// Marks every unlocked (non-`NotifiedAbsence`) passenger Present in one
  /// tap — the common case on a normal trip, and the tedious part of this
  /// screen without it (tapping through a full bus one row at a time).
  void _markAllPresent() {
    HapticFeedback.mediumImpact();
    for (final r in _records) {
      if (r.status != AttendanceStatus.notifiedAbsence) {
        _setStatus(r.userId, AttendanceStatus.present, haptic: false);
      }
    }
  }

  Future<void> _save() async {
    if (!_hasChanges) return;
    setState(() => _isSaving = true);
    try {
      await ref.read(tripsApiProvider).updateAttendance(widget.tripId, UpdateAttendanceBody(_changes));
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      setState(() { _isSaving = false; _changes.clear(); });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Attendance saved'), behavior: SnackBarBehavior.floating),
      );
    } catch (e) {
      if (!mounted) return;
      HapticFeedback.heavyImpact();
      setState(() => _isSaving = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not save attendance. Please try again.'),
            backgroundColor: Colors.red, behavior: SnackBarBehavior.floating),
      );
    }
  }

  // 4. Build

  Future<bool> _confirmDiscard() async {
    if (!_hasChanges) return true;
    final discard = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: _surface,
        title: const Text('Discard changes?', style: TextStyle(color: Colors.white)),
        content: const Text(
          'You marked attendance for one or more passengers but haven\'t saved yet.',
          style: TextStyle(color: Colors.white70),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Keep editing')),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Discard', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );
    return discard ?? false;
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !_hasChanges,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        if (await _confirmDiscard() && mounted) Navigator.of(context).pop();
      },
      child: Scaffold(
        backgroundColor: _bg,
        appBar: AppBar(
          backgroundColor: _surface,
          title: const Text('Passengers', style: TextStyle(color: Colors.white)),
          actions: [
            if (!_isLoading && _error == null && _records.isNotEmpty)
              TextButton.icon(
                onPressed: _markAllPresent,
                icon:  const Icon(Icons.done_all_rounded, size: 18, color: _amber),
                label: const Text('All present', style: TextStyle(color: _amber, fontSize: 13)),
              ),
          ],
        ),
        body: _isLoading
            ? const Center(child: CircularProgressIndicator(color: _amber, strokeWidth: 2))
            : _error != null
                ? _buildError(_error!)
                : _buildList(),
        bottomNavigationBar: _isLoading || _error != null
            ? null
            : SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: FilledButton(
                    onPressed: (_hasChanges && !_isSaving) ? _save : null,
                    child: _isSaving
                        ? const SizedBox(
                            width: 20, height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                          )
                        : Text(_hasChanges ? 'Save' : 'No changes'),
                  ),
                ),
              ),
      ),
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

  Widget _buildList() {
    if (_records.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: const [
            Icon(Icons.people_outline, size: 56, color: Colors.white12),
            SizedBox(height: 12),
            Text('No passengers assigned to this route', style: TextStyle(color: Colors.white38, fontSize: 14)),
          ],
        ),
      );
    }

    return ListView.separated(
      padding:   const EdgeInsets.fromLTRB(16, 16, 16, 16),
      itemCount: _records.length,
      separatorBuilder: (_, __) => const SizedBox(height: 8),
      itemBuilder: (ctx, i) => _PassengerRow(
        record:    _records[i],
        onChanged: (status) => _setStatus(_records[i].userId, status),
      ),
    );
  }
}

// ── Passenger row ─────────────────────────────────────────────────────────

class _PassengerRow extends StatelessWidget {
  final AttendanceRecordDto              record;
  final ValueChanged<AttendanceStatus>   onChanged;

  const _PassengerRow({required this.record, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    // Backend allows NotifiedAbsence → Present, but the screen spec is
    // explicit: these rows are fully locked, badge-only.
    final isLocked = record.status == AttendanceStatus.notifiedAbsence;

    return Container(
      padding:    const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color:        Colors.white.withAlpha(8),
        borderRadius: BorderRadius.circular(12),
        border:       Border.all(color: Colors.white.withAlpha(15)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(record.userName, style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w600)),
                if (isLocked) ...[
                  const SizedBox(height: 4),
                  Container(
                    padding:    const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color:        _blue.withAlpha(30),
                      borderRadius: BorderRadius.circular(20),
                      border:       Border.all(color: _blue.withAlpha(80)),
                    ),
                    child: const Text('Notified absence', style: TextStyle(color: _blue, fontSize: 11, fontWeight: FontWeight.w600)),
                  ),
                ],
              ],
            ),
          ),
          if (!isLocked)
            _ThreeStateToggle(status: record.status, onChanged: onChanged),
        ],
      ),
    );
  }
}

class _ThreeStateToggle extends StatelessWidget {
  final AttendanceStatus              status;
  final ValueChanged<AttendanceStatus> onChanged;

  const _ThreeStateToggle({required this.status, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        _toggleButton(Icons.remove, Colors.white38, AttendanceStatus.unknown, 'Unknown'),
        const SizedBox(width: 6),
        _toggleButton(Icons.close, _red, AttendanceStatus.absent, 'Absent'),
        const SizedBox(width: 6),
        _toggleButton(Icons.check, _green, AttendanceStatus.present, 'Present'),
      ],
    );
  }

  Widget _toggleButton(IconData icon, Color color, AttendanceStatus target, String label) {
    final selected = status == target;
    return Tooltip(
      message: label,
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap:        () => onChanged(target),
        child: Container(
          width:  36,
          height: 36,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: selected ? color.withAlpha(40) : Colors.white.withAlpha(8),
            border: Border.all(color: selected ? color : Colors.white24),
          ),
          child: Icon(icon, size: 18, color: selected ? color : Colors.white38),
        ),
      ),
    );
  }
}
