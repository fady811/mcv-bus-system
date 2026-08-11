/// PulseRing — animated pulsing ring around a child widget.
///
/// Used on the employee tracking screen to indicate the live bus position
/// and on the splash screen logo. The ring expands and fades on a loop.
///
/// Usage:
/// ```dart
/// PulseRing(
///   color: Color(0xFF22C55E),  // green for on-time
///   child: Icon(Icons.circle, size: 12),
/// )
/// ```
library;

import 'package:flutter/material.dart';

class PulseRing extends StatefulWidget {
  final Widget child;

  /// Ring colour — typically green (on-time), amber (delayed), red (critical).
  final Color color;

  /// Diameter of the outermost ring at peak expansion.
  final double outerDiameter;

  const PulseRing({
    super.key,
    required this.child,
    required this.color,
    this.outerDiameter = 48,
  });

  @override
  State<PulseRing> createState() => _PulseRingState();
}

class _PulseRingState extends State<PulseRing>
    with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;
  late Animation<double>   _scale;
  late Animation<double>   _opacity;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync:    this,
      duration: const Duration(milliseconds: 1400),
    )..repeat();

    _scale = Tween<double>(begin: 0.6, end: 1.0).animate(
      CurvedAnimation(parent: _ctrl, curve: Curves.easeOut),
    );
    _opacity = Tween<double>(begin: 0.7, end: 0.0).animate(
      CurvedAnimation(parent: _ctrl, curve: Curves.easeOut),
    );
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width:  widget.outerDiameter,
      height: widget.outerDiameter,
      child: Stack(
        alignment: Alignment.center,
        children: [
          // Animated ring layer
          AnimatedBuilder(
            animation: _ctrl,
            builder: (_, __) {
              return Opacity(
                opacity: _opacity.value,
                child: Transform.scale(
                  scale: _scale.value,
                  child: Container(
                    width:  widget.outerDiameter,
                    height: widget.outerDiameter,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: widget.color,
                        width: 2,
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
          // Static child in the centre
          widget.child,
        ],
      ),
    );
  }
}
