/// RatingStars — tappable 1–5 star row used on the Rate Trip modal.
///
/// Usage:
/// ```dart
/// RatingStars(
///   value: _tripRating,
///   onChanged: (v) => setState(() => _tripRating = v),
/// )
/// ```
library;

import 'package:flutter/material.dart';

const _amber = Color(0xFFF59E0B);

class RatingStars extends StatelessWidget {
  /// Current rating, 0–5. 0 = no selection yet.
  final int value;

  /// Null renders a read-only row (no tap targets) — used to show an
  /// already-submitted rating.
  final ValueChanged<int>? onChanged;

  final double size;

  const RatingStars({
    super.key,
    required this.value,
    this.onChanged,
    this.size = 32,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: List.generate(5, (i) {
        final starIndex = i + 1;
        final filled    = starIndex <= value;
        final icon = Icon(
          filled ? Icons.star_rounded : Icons.star_border_rounded,
          color: filled ? _amber : Colors.white24,
          size:  size,
        );

        if (onChanged == null) return icon;

        return InkWell(
          borderRadius: BorderRadius.circular(size),
          onTap:        () => onChanged!(starIndex),
          child:        Padding(
            padding: const EdgeInsets.all(2),
            child:   icon,
          ),
        );
      }),
    );
  }
}
