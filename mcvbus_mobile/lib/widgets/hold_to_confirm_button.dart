/// HoldToConfirmButton — press-and-hold-for-N-seconds confirmation button.
///
/// Used for destructive/irreversible actions (e.g. ending a trip) where a
/// single tap is too easy to trigger by accident. A ring fills clockwise
/// over [holdDuration]; releasing early cancels and the ring resets.
///
/// Usage:
/// ```dart
/// HoldToConfirmButton(
///   label: 'End Trip',
///   icon: Icons.stop_circle_outlined,
///   color: Colors.red,
///   onConfirmed: _endTrip,
/// )
/// ```
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;

class HoldToConfirmButton extends StatefulWidget {
  final String        label;
  final IconData       icon;
  final Color          color;
  final VoidCallback   onConfirmed;
  final Duration       holdDuration;
  final bool           enabled;

  const HoldToConfirmButton({
    super.key,
    required this.label,
    required this.icon,
    required this.color,
    required this.onConfirmed,
    this.holdDuration = const Duration(seconds: 2),
    this.enabled = true,
  });

  @override
  State<HoldToConfirmButton> createState() => _HoldToConfirmButtonState();
}

class _HoldToConfirmButtonState extends State<HoldToConfirmButton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: widget.holdDuration)
      ..addStatusListener((status) {
        if (status == AnimationStatus.completed) {
          HapticFeedback.heavyImpact();
          widget.onConfirmed();
          _ctrl.reset();
        }
      });
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _start() {
    if (!widget.enabled) return;
    HapticFeedback.lightImpact(); // felt the moment the hold begins
    _ctrl.forward();
  }

  void _cancel() {
    if (_ctrl.status != AnimationStatus.completed) _ctrl.reverse();
  }

  /// "Hold… 2s" style countdown — tells the driver exactly how much longer,
  /// rather than a static "Hold to confirm…" that doesn't move.
  String get _holdLabel {
    final remaining = (widget.holdDuration.inMilliseconds * (1 - _ctrl.value) / 1000).ceil();
    return 'Keep holding… ${remaining}s';
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onLongPressStart: (_) => _start(),
      onLongPressEnd:   (_) => _cancel(),
      onLongPressCancel: _cancel,
      child: AnimatedBuilder(
        animation: _ctrl,
        builder: (context, child) {
          return Container(
            height:     52,
            decoration: BoxDecoration(
              color: widget.enabled
                  ? widget.color.withAlpha(20)
                  : Colors.white.withAlpha(8),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: widget.enabled ? widget.color.withAlpha(120) : Colors.white24,
              ),
            ),
            clipBehavior: Clip.antiAlias,
            child: Stack(
              alignment: Alignment.center,
              children: [
                // Fill progress — grows left to right as the hold continues
                FractionallySizedBox(
                  alignment:    Alignment.centerLeft,
                  widthFactor:  _ctrl.value,
                  child: Container(color: widget.color.withAlpha(60)),
                ),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(widget.icon, color: widget.enabled ? widget.color : Colors.white38, size: 20),
                    const SizedBox(width: 8),
                    Text(
                      _ctrl.value > 0 ? _holdLabel : widget.label,
                      style: TextStyle(
                        color:      widget.enabled ? widget.color : Colors.white38,
                        fontWeight: FontWeight.bold,
                        fontSize:   15,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
