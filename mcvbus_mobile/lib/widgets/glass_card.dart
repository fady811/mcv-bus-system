/// GlassCard — frosted-glass container used throughout the app.
///
/// Mirrors the `GlassCard` from the admin dashboard:
///   `bg-white/5 backdrop-blur border border-white/10 rounded-2xl`
///
/// Usage:
/// ```dart
/// GlassCard(
///   child: Text('hello'),
/// )
/// GlassCard.tight(padding: EdgeInsets.all(8), child: ...)
/// ```
library;

import 'package:flutter/material.dart';

class GlassCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final double borderRadius;

  /// Standard glass card with comfortable padding.
  const GlassCard({
    super.key,
    required this.child,
    this.padding      = const EdgeInsets.all(16),
    this.borderRadius = 16,
  });

  /// Glass card with minimal padding — useful for image or map tiles.
  const GlassCard.tight({
    super.key,
    required this.child,
    this.padding      = EdgeInsets.zero,
    this.borderRadius = 16,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        // bg-white/5
        color:        Colors.white.withAlpha(13),
        borderRadius: BorderRadius.circular(borderRadius),
        border: Border.all(
          // border-white/10
          color: Colors.white.withAlpha(26),
        ),
      ),
      child: child,
    );
  }
}
