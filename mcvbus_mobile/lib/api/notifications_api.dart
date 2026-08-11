/// NotificationsApi — thin HTTP layer for /notifications endpoints.
library;

import 'package:dio/dio.dart';
import '../models/notification.dart';

class NotificationsApi {
  final Dio _dio;
  const NotificationsApi(this._dio);

  /// GET /notifications
  /// Returns the user's notification inbox, optionally filtered.
  ///
  /// Handles both response shapes:
  ///   • Paged object: `{ items: [...], page, pageSize, totalCount, totalPages }`
  ///   • Flat array:   `[...]`  (current backend implementation)
  Future<PagedResult<NotificationDto>> getList({
    bool?   isRead,
    String? type,
    int     page     = 1,
    int     pageSize = 25,
  }) async {
    final params = <String, dynamic>{
      'page':     page,
      'pageSize': pageSize,
      if (isRead != null) 'isRead': isRead,
      if (type   != null) 'type':   type,
    };
    final response = await _dio.get<dynamic>(
      '/notifications',
      queryParameters: params,
    );

    final data = response.data;

    // Backend currently returns a flat array — wrap it in a synthetic PagedResult.
    if (data is List) {
      final items = data
          .map((e) => NotificationDto.fromJson(e as Map<String, dynamic>))
          .toList();
      return PagedResult(
        items:      items,
        page:       page,
        pageSize:   pageSize,
        totalCount: items.length,
        totalPages: 1,
      );
    }

    // Future-proof: accept a proper paged object if the backend ever sends one.
    return PagedResult.fromJson(
      data as Map<String, dynamic>,
      NotificationDto.fromJson,
    );
  }

  /// GET /notifications/unread-count
  /// Returns { count: int }.
  Future<int> getUnreadCount() async {
    final response = await _dio.get<dynamic>('/notifications/unread-count');
    return (response.data as Map<String, dynamic>)['count'] as int? ?? 0;
  }

  /// POST /notifications/{id}/read
  /// Marks a single notification read. 404 is silently ignored per spec.
  Future<void> markRead(int id) async {
    try {
      await _dio.post<void>('/notifications/$id/read');
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) return; // already gone — ignore
      rethrow;
    }
  }

  /// POST /notifications/read-all
  /// Marks every notification for this user as read.
  Future<void> markAllRead() async {
    await _dio.post<void>('/notifications/read-all');
  }

  /// PATCH /users/{userId}/fcm-token
  /// Called when Firebase issues a new FCM registration token.
  Future<void> updateFcmToken(int userId, String token) async {
    await _dio.patch<void>(
      '/users/$userId/fcm-token',
      data: {'fcmToken': token},
    );
  }
}
