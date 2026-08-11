/// NewRequestScreen — 3-step request submission flow.
///
/// Step 1: Pick request type (4 cards)
/// Step 2: Fill type-specific details + date
/// Step 3: Confirm + optional reason + submit
library;

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../models/request.dart';
import '../../store/request_provider.dart';

// ── Constants ─────────────────────────────────────────────────────────────

const _amber  = Color(0xFFF59E0B);
const _surface = Color(0xFF161B22);
const _bg      = Color(0xFF0D1117);

// ── Request type metadata ─────────────────────────────────────────────────

class _TypeMeta {
  final String   key;
  final String   label;
  final String   subtitle;
  final IconData icon;

  const _TypeMeta({
    required this.key,
    required this.label,
    required this.subtitle,
    required this.icon,
  });
}

const _types = [
  _TypeMeta(
    key:      'RouteChange',
    label:    'Route Change',
    subtitle: 'Request a different route',
    icon:     Icons.route_outlined,
  ),
  _TypeMeta(
    key:      'Absence',
    label:    'Absence',
    subtitle: 'Notify about an absence',
    icon:     Icons.event_busy_outlined,
  ),
  _TypeMeta(
    key:      'LateArrival',
    label:    'Late Arrival',
    subtitle: 'Inform expected late arrival',
    icon:     Icons.alarm_outlined,
  ),
  _TypeMeta(
    key:      'TemporaryStopChange',
    label:    'Stop Change',
    subtitle: 'Board from a different stop',
    icon:     Icons.place_outlined,
  ),
];

// ── Screen ────────────────────────────────────────────────────────────────

class NewRequestScreen extends ConsumerStatefulWidget {
  const NewRequestScreen({super.key});

  @override
  ConsumerState<NewRequestScreen> createState() => _NewRequestScreenState();
}

class _NewRequestScreenState extends ConsumerState<NewRequestScreen> {
  int _step = 0; // 0 = type, 1 = details, 2 = confirm

  // ── Step 1 state ──────────────────────────────────────────────────────
  _TypeMeta? _selectedType;

  // ── Step 2 state ──────────────────────────────────────────────────────
  DateTime _targetDate = DateTime.now().add(const Duration(days: 1));

  // RouteChange
  List<RouteDto>      _routes     = [];
  RouteDto?           _selectedRoute;
  List<RouteStopDto>  _routeStops = [];
  RouteStopDto?       _selectedStop;
  bool                _loadingRoutes = false;
  bool                _loadingStops  = false;

  // Absence
  String _absenceReason = 'Sick';

  // LateArrival
  TimeOfDay _arrivalTime = const TimeOfDay(hour: 8, minute: 30);

  // TemporaryStopChange
  List<StopDto> _stops           = [];
  StopDto?      _selectedTempStop;
  bool          _loadingStops2   = false;

  // ── Step 3 state ──────────────────────────────────────────────────────
  final _reasonCtrl = TextEditingController();
  String? _submitError;

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  // ── Data loaders ──────────────────────────────────────────────────────

  Future<void> _loadRoutes() async {
    if (_routes.isNotEmpty) return;
    setState(() => _loadingRoutes = true);
    try {
      final api    = ref.read(requestsApiProvider);
      final routes = await api.getRoutes();
      setState(() { _routes = routes; _loadingRoutes = false; });
    } catch (_) {
      setState(() => _loadingRoutes = false);
    }
  }

  Future<void> _loadRouteStops(int routeId) async {
    setState(() { _routeStops = []; _selectedStop = null; _loadingStops = true; });
    try {
      final api    = ref.read(requestsApiProvider);
      final detail = await api.getRouteDetail(routeId);
      setState(() { _routeStops = detail?.stops ?? []; _loadingStops = false; });
    } catch (_) {
      setState(() => _loadingStops = false);
    }
  }

  Future<void> _loadStops() async {
    if (_stops.isNotEmpty) return;
    setState(() => _loadingStops2 = true);
    try {
      final api   = ref.read(requestsApiProvider);
      final stops = await api.getStops();
      setState(() { _stops = stops; _loadingStops2 = false; });
    } catch (_) {
      setState(() => _loadingStops2 = false);
    }
  }

  // ── Navigation ────────────────────────────────────────────────────────

  void _next() {
    if (_step == 0 && _selectedType == null) return;
    if (_step == 1 && !_step2Valid()) return;

    if (_step == 1) {
      // Pre-load data on entering step 2
    }

    setState(() => _step++);
  }

  void _back() {
    if (_step == 0) {
      Navigator.of(context).pop();
    } else {
      setState(() => _step--);
    }
  }

  bool _step2Valid() {
    final type = _selectedType!.key;
    if (type == 'RouteChange') {
      return _selectedRoute != null && _selectedStop != null;
    }
    if (type == 'TemporaryStopChange') {
      return _selectedTempStop != null;
    }
    return true; // Absence and LateArrival always valid
  }

  Future<void> _submit() async {
    setState(() => _submitError = null);

    final type    = _selectedType!.key;
    final dateStr = '${_targetDate.year.toString().padLeft(4,'0')}'
                    '-${_targetDate.month.toString().padLeft(2,'0')}'
                    '-${_targetDate.day.toString().padLeft(2,'0')}';

    final body = NewRequestBody(
      requestType:          type,
      targetDate:           dateStr,
      reason:               _reasonCtrl.text.trim().isEmpty
                                ? null
                                : _reasonCtrl.text.trim(),
      requestedRouteId:     type == 'RouteChange'         ? _selectedRoute?.routeId : null,
      requestedStopId:      type == 'RouteChange'         ? _selectedStop?.stopId   : null,
      absenceReason:        type == 'Absence'             ? _absenceReason          : null,
      expectedArrivalTime:  type == 'LateArrival'
          ? '${_arrivalTime.hour.toString().padLeft(2,'0')}:${_arrivalTime.minute.toString().padLeft(2,'0')}:00'
          : null,
      targetStopId:         type == 'TemporaryStopChange' ? _selectedTempStop?.stopId : null,
    );

    final error = await ref.read(requestProvider.notifier).submit(body);
    if (!mounted) return;

    if (error == null) {
      // Success — pop and show snackbar on parent
      Navigator.of(context).pop('submitted');
    } else {
      setState(() {
        _submitError = error == 'DUPLICATE_REQUEST'
            ? 'You already have a pending request for this date.'
            : 'Submission failed. Please check your details and try again.';
      });
    }
  }

  // ── Build ─────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final isSubmitting = ref.watch(
      requestProvider.select((s) => s.isSubmitting),
    );

    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        backgroundColor: _surface,
        leading: IconButton(
          icon: Icon(_step == 0 ? Icons.close : Icons.arrow_back),
          onPressed: _back,
        ),
        title: Text(_stepTitle()),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(4),
          child: _StepBar(step: _step),
        ),
      ),
      body: AnimatedSwitcher(
        duration: const Duration(milliseconds: 250),
        transitionBuilder: (child, anim) => FadeTransition(
          opacity: anim,
          child: child,
        ),
        child: KeyedSubtree(
          key: ValueKey(_step),
          child: switch (_step) {
            0 => _buildStep1(),
            1 => _buildStep2(),
            _ => _buildStep3(isSubmitting),
          },
        ),
      ),
      bottomNavigationBar: _step > 0
          ? SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                child: _step == 2
                    ? FilledButton(
                        onPressed: isSubmitting ? null : _submit,
                        child: isSubmitting
                            ? const SizedBox(
                                height: 20,
                                width:  20,
                                child:  CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color:       Colors.black,
                                ),
                              )
                            : const Text('Submit Request'),
                      )
                    : FilledButton(
                        onPressed: _step2Valid() ? _next : null,
                        child: const Text('Continue'),
                      ),
              ),
            )
          : null,
    );
  }

  String _stepTitle() => switch (_step) {
    0 => 'New Request',
    1 => _selectedType?.label ?? 'Details',
    _ => 'Confirm',
  };

  // ── Step 1: Type selection ─────────────────────────────────────────────

  Widget _buildStep1() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Padding(
          padding: EdgeInsets.only(bottom: 16),
          child: Text(
            'What do you need?',
            style: TextStyle(
              color:      Colors.white,
              fontSize:   20,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
        for (final type in _types)
          _TypeCard(
            meta:       type,
            isSelected: _selectedType?.key == type.key,
            onTap: () {
              setState(() { _selectedType = type; });
              // Pre-load data for this type
              if (type.key == 'RouteChange') _loadRoutes();
              if (type.key == 'TemporaryStopChange') _loadStops();
              Future.delayed(const Duration(milliseconds: 120), _next);
            },
          ),
      ],
    );
  }

  // ── Step 2: Details ───────────────────────────────────────────────────

  Widget _buildStep2() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Date picker (always shown)
        _SectionLabel('Target Date'),
        _DateField(
          date:     _targetDate,
          onPicked: (d) => setState(() => _targetDate = d),
        ),
        const SizedBox(height: 24),

        // Type-specific fields
        if (_selectedType?.key == 'RouteChange') ..._buildRouteChangeFields(),
        if (_selectedType?.key == 'Absence')     ..._buildAbsenceFields(),
        if (_selectedType?.key == 'LateArrival') ..._buildLateArrivalFields(),
        if (_selectedType?.key == 'TemporaryStopChange') ..._buildStopChangeFields(),

        const SizedBox(height: 80), // room for bottom button
      ],
    );
  }

  List<Widget> _buildRouteChangeFields() {
    return [
      _SectionLabel('New Route'),
      if (_loadingRoutes)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 16),
          child: Center(child: CircularProgressIndicator(color: _amber, strokeWidth: 2)),
        )
      else
        _DropdownField<RouteDto>(
          hint:     'Select route',
          value:    _selectedRoute,
          items:    _routes,
          label:    (r) => r.routeName,
          onChanged: (r) {
            setState(() { _selectedRoute = r; _selectedStop = null; _routeStops = []; });
            if (r != null) _loadRouteStops(r.routeId);
          },
        ),

      if (_selectedRoute != null) ...[
        const SizedBox(height: 24),
        _SectionLabel('Boarding Stop'),
        if (_loadingStops)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 16),
            child: Center(child: CircularProgressIndicator(color: _amber, strokeWidth: 2)),
          )
        else
          _DropdownField<RouteStopDto>(
            hint:     'Select stop',
            value:    _selectedStop,
            items:    _routeStops,
            label:    (s) => '${s.stopOrder}. ${s.stopName}'
                + (s.scheduledTime != null ? '  (${s.scheduledTime})' : ''),
            onChanged: (s) => setState(() => _selectedStop = s),
          ),
      ],
    ];
  }

  List<Widget> _buildAbsenceFields() {
    const reasons = ['Sick', 'Personal', 'Other'];
    return [
      _SectionLabel('Reason'),
      for (final r in reasons)
        RadioListTile<String>(
          value:       r,
          groupValue:  _absenceReason,
          onChanged:   (v) => setState(() => _absenceReason = v!),
          title:       Text(r, style: const TextStyle(color: Colors.white)),
          activeColor: _amber,
          contentPadding: EdgeInsets.zero,
        ),
    ];
  }

  List<Widget> _buildLateArrivalFields() {
    return [
      _SectionLabel('Expected Arrival Time'),
      _TimeField(
        time:     _arrivalTime,
        onPicked: (t) => setState(() => _arrivalTime = t),
      ),
    ];
  }

  List<Widget> _buildStopChangeFields() {
    return [
      _SectionLabel('Temporary Boarding Stop'),
      if (_loadingStops2)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 16),
          child: Center(child: CircularProgressIndicator(color: _amber, strokeWidth: 2)),
        )
      else
        _DropdownField<StopDto>(
          hint:     'Select stop',
          value:    _selectedTempStop,
          items:    _stops,
          label:    (s) => s.stopName,
          onChanged: (s) => setState(() => _selectedTempStop = s),
        ),
    ];
  }

  // ── Step 3: Confirm ───────────────────────────────────────────────────

  Widget _buildStep3(bool isSubmitting) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Summary card
        Container(
          padding:    const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color:        Colors.white.withAlpha(10),
            borderRadius: BorderRadius.circular(12),
            border:       Border.all(color: Colors.white.withAlpha(20)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _SummaryRow('Type',  _selectedType?.label ?? ''),
              _SummaryRow(
                'Date',
                '${_targetDate.day.toString().padLeft(2,'0')}/'
                '${_targetDate.month.toString().padLeft(2,'0')}/'
                '${_targetDate.year}',
              ),
              if (_selectedType?.key == 'RouteChange' && _selectedRoute != null)
                _SummaryRow('Route', _selectedRoute!.routeName),
              if (_selectedType?.key == 'RouteChange' && _selectedStop != null)
                _SummaryRow('Stop', _selectedStop!.stopName),
              if (_selectedType?.key == 'Absence')
                _SummaryRow('Absence reason', _absenceReason),
              if (_selectedType?.key == 'LateArrival')
                _SummaryRow(
                  'Expected time',
                  '${_arrivalTime.hour.toString().padLeft(2,'0')}:'
                  '${_arrivalTime.minute.toString().padLeft(2,'0')}',
                ),
              if (_selectedType?.key == 'TemporaryStopChange' && _selectedTempStop != null)
                _SummaryRow('Temp stop', _selectedTempStop!.stopName),
            ],
          ),
        ),
        const SizedBox(height: 24),

        // Optional reason
        const Text(
          'Additional notes (optional)',
          style: TextStyle(color: Colors.white54, fontSize: 13),
        ),
        const SizedBox(height: 8),
        TextFormField(
          controller:  _reasonCtrl,
          maxLines:    3,
          style:       const TextStyle(color: Colors.white),
          decoration:  const InputDecoration(
            hintText: 'Any details you\'d like to add…',
          ),
        ),
        const SizedBox(height: 16),

        // Error
        if (_submitError != null)
          Container(
            padding:    const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color:        Colors.red.withAlpha(26),
              borderRadius: BorderRadius.circular(8),
              border:       Border.all(color: Colors.red.withAlpha(77)),
            ),
            child: Row(
              children: [
                const Icon(Icons.error_outline, color: Colors.red, size: 18),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    _submitError!,
                    style: const TextStyle(color: Colors.red, fontSize: 13),
                  ),
                ),
              ],
            ),
          ),

        const SizedBox(height: 80),
      ],
    );
  }
}

// ── Sub-widgets ───────────────────────────────────────────────────────────

class _StepBar extends StatelessWidget {
  final int step;
  const _StepBar({required this.step});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: List.generate(3, (i) {
        final active = i <= step;
        return Expanded(
          child: Container(
            height: 3,
            margin: EdgeInsets.only(right: i < 2 ? 2 : 0),
            color:  active ? _amber : Colors.white12,
          ),
        );
      }),
    );
  }
}

class _TypeCard extends StatelessWidget {
  final _TypeMeta  meta;
  final bool       isSelected;
  final VoidCallback onTap;

  const _TypeCard({
    required this.meta,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            padding:    const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color:        isSelected
                  ? _amber.withAlpha(30)
                  : Colors.white.withAlpha(8),
              borderRadius: BorderRadius.circular(14),
              border:       Border.all(
                color: isSelected ? _amber : Colors.white.withAlpha(20),
                width: isSelected ? 1.5 : 1,
              ),
            ),
            child: Row(
              children: [
                Container(
                  width:  48,
                  height: 48,
                  decoration: BoxDecoration(
                    color:        _amber.withAlpha(isSelected ? 40 : 20),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(meta.icon, color: _amber, size: 26),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        meta.label,
                        style: TextStyle(
                          color:      isSelected ? _amber : Colors.white,
                          fontSize:   16,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        meta.subtitle,
                        style: TextStyle(
                          color:    Colors.white.withAlpha(128),
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
                Icon(
                  Icons.arrow_forward_ios,
                  size:  16,
                  color: isSelected ? _amber : Colors.white24,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  final String text;
  const _SectionLabel(this.text);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text(
        text,
        style: const TextStyle(
          color:      Colors.white54,
          fontSize:   12,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.8,
        ),
      ),
    );
  }
}

class _DateField extends StatelessWidget {
  final DateTime    date;
  final void Function(DateTime) onPicked;
  const _DateField({required this.date, required this.onPicked});

  @override
  Widget build(BuildContext context) {
    final label = '${date.day.toString().padLeft(2,'0')}/'
                  '${date.month.toString().padLeft(2,'0')}/'
                  '${date.year}';
    return GestureDetector(
      onTap: () async {
        final picked = await showDatePicker(
          context:     context,
          initialDate: date,
          firstDate:   DateTime.now(),
          lastDate:    DateTime.now().add(const Duration(days: 90)),
          builder:     (ctx, child) => Theme(
            data: ThemeData.dark().copyWith(
              colorScheme: const ColorScheme.dark(primary: _amber),
            ),
            child: child!,
          ),
        );
        if (picked != null) onPicked(picked);
      },
      child: Container(
        padding:    const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
          color:        Colors.white.withAlpha(13),
          borderRadius: BorderRadius.circular(10),
          border:       Border.all(color: Colors.white12),
        ),
        child: Row(
          children: [
            const Icon(Icons.calendar_today_outlined, color: Colors.white54, size: 18),
            const SizedBox(width: 10),
            Text(label, style: const TextStyle(color: Colors.white, fontSize: 15)),
          ],
        ),
      ),
    );
  }
}

class _TimeField extends StatelessWidget {
  final TimeOfDay   time;
  final void Function(TimeOfDay) onPicked;
  const _TimeField({required this.time, required this.onPicked});

  @override
  Widget build(BuildContext context) {
    final label = '${time.hour.toString().padLeft(2,'0')}:'
                  '${time.minute.toString().padLeft(2,'0')}';
    return GestureDetector(
      onTap: () async {
        final picked = await showTimePicker(
          context:     context,
          initialTime: time,
          builder:     (ctx, child) => Theme(
            data: ThemeData.dark().copyWith(
              colorScheme: const ColorScheme.dark(primary: _amber),
            ),
            child: child!,
          ),
        );
        if (picked != null) onPicked(picked);
      },
      child: Container(
        padding:    const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
          color:        Colors.white.withAlpha(13),
          borderRadius: BorderRadius.circular(10),
          border:       Border.all(color: Colors.white12),
        ),
        child: Row(
          children: [
            const Icon(Icons.access_time_outlined, color: Colors.white54, size: 18),
            const SizedBox(width: 10),
            Text(label, style: const TextStyle(color: Colors.white, fontSize: 15)),
          ],
        ),
      ),
    );
  }
}

class _DropdownField<T> extends StatelessWidget {
  final String   hint;
  final T?       value;
  final List<T>  items;
  final String Function(T) label;
  final void Function(T?) onChanged;

  const _DropdownField({
    required this.hint,
    required this.value,
    required this.items,
    required this.label,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return DropdownButtonFormField<T>(
      value:       value,
      hint:        Text(hint, style: const TextStyle(color: Colors.white38)),
      dropdownColor: _surface,
      style:       const TextStyle(color: Colors.white),
      decoration: InputDecoration(
        filled:    true,
        fillColor: Colors.white.withAlpha(13),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide:   const BorderSide(color: Colors.white12),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide:   const BorderSide(color: Colors.white12),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide:   const BorderSide(color: _amber, width: 1.5),
        ),
      ),
      onChanged: onChanged,
      items: items
          .map((item) => DropdownMenuItem<T>(
                value: item,
                child: Text(
                  label(item),
                  overflow: TextOverflow.ellipsis,
                ),
              ))
          .toList(),
    );
  }
}

class _SummaryRow extends StatelessWidget {
  final String label;
  final String value;
  const _SummaryRow(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 110,
            child: Text(
              label,
              style: const TextStyle(color: Colors.white38, fontSize: 13),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(color: Colors.white, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }
}
