/// Notification domain models used by the notifications screen.
library;

import '../utils/enums.dart';

// ── Generic paged result ──────────────────────────────────────────────────

/// Generic wrapper for paginated API responses.
/// Matches: { items, page, pageSize, totalCount, totalPages }
class PagedResult<T> {
  final List<T> items;
  final int     page;
  final int     pageSize;
  final int     totalCount;
  final int     totalPages;

  const PagedResult({
    required this.items,
    required this.page,
    required this.pageSize,
    required this.totalCount,
    required this.totalPages,
  });

  bool get hasMore => page < totalPages;

  factory PagedResult.fromJson(
    Map<String, dynamic> json,
    T Function(Map<String, dynamic>) fromItem,
  ) {
    final rawItems = (json['items'] as List<dynamic>? ?? []);
    return PagedResult(
      items:      rawItems.map((e) => fromItem(e as Map<String, dynamic>)).toList(),
      page:       json['page']       as int? ?? 1,
      pageSize:   json['pageSize']   as int? ?? 20,
      totalCount: json['totalCount'] as int? ?? 0,
      totalPages: json['totalPages'] as int? ?? 1,
    );
  }
}

// ── Notification ──────────────────────────────────────────────────────────

/// A single notification item from GET /notifications.
class NotificationDto {
  final int              notificationId;
  final NotificationType notificationType;
  final String           title;
  final String           body;

  /// The kind of entity this notification links to ("Trip", "Request", …).
  final String? relatedEntityType;

  /// The ID of that entity — used for deep-link navigation.
  final int? relatedEntityId;

  final bool     isRead;
  final DateTime createdAt;

  const NotificationDto({
    required this.notificationId,
    required this.notificationType,
    required this.title,
    required this.body,
    this.relatedEntityType,
    this.relatedEntityId,
    required this.isRead,
    required this.createdAt,
  });

  factory NotificationDto.fromJson(Map<String, dynamic> json) {
    return NotificationDto(
      notificationId:   json['notificationId']   as int,
      notificationType: _parseType(json['notificationType'] as String? ?? ''),
      title:            json['title']            as String,
      body:             json['body']             as String,
      relatedEntityType: json['relatedEntityType'] as String?,
      relatedEntityId:   (json['relatedEntityId'] as num?)?.toInt(),
      isRead:            json['isRead']           as bool? ?? false,
      createdAt:         DateTime.parse(json['createdAt'] as String),
    );
  }

  static NotificationType _parseType(String raw) {
    return switch (raw.toLowerCase()) {
      'arrival'   => NotificationType.arrival,
      'delay'     => NotificationType.delay,
      'incident'  => NotificationType.incident,
      'approval'  => NotificationType.approval,
      'reminder'  => NotificationType.reminder,
      'broadcast' => NotificationType.broadcast,
      _           => NotificationType.reminder,
    };
  }

  NotificationDto copyWith({bool? isRead}) {
    return NotificationDto(
      notificationId:    notificationId,
      notificationType:  notificationType,
      title:             title,
      body:              body,
      relatedEntityType: relatedEntityType,
      relatedEntityId:   relatedEntityId,
      isRead:            isRead ?? this.isRead,
      createdAt:         createdAt,
    );
  }
}
