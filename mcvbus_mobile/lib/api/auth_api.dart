/// Auth API — thin HTTP layer, no business logic.
library;

import 'package:dio/dio.dart';
import '../models/auth_response.dart';
import '../models/user.dart';

class AuthApi {
  final Dio _dio;

  const AuthApi(this._dio);

  /// POST /auth/login
  Future<AuthResponse> login({
    required String employeeNumber,
    required String password,
    String? fcmToken,
    String? deviceInfo,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/auth/login',
      data: {
        'employeeNumber': employeeNumber,
        'password':       password,
        if (fcmToken   != null) 'fcmToken':   fcmToken,
        if (deviceInfo != null) 'deviceInfo': deviceInfo,
      },
    );
    return AuthResponse.fromJson(response.data!);
  }

  /// POST /auth/refresh
  /// Intentionally uses a plain Dio instance (no auth interceptor) to
  /// prevent an infinite retry loop on 401 from the refresh endpoint itself.
  Future<AuthResponse> refresh(String refreshToken) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/auth/refresh',
      data: {'refreshToken': refreshToken},
    );
    return AuthResponse.fromJson(response.data!);
  }

  /// POST /auth/logout
  Future<void> logout(String refreshToken) async {
    await _dio.post<void>(
      '/auth/logout',
      data: {'refreshToken': refreshToken},
    );
  }

  /// GET /auth/me
  Future<UserProfile> me() async {
    final response = await _dio.get<Map<String, dynamic>>('/auth/me');
    return UserProfile.fromJson(response.data!);
  }

  /// POST /auth/change-password
  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    await _dio.post<void>(
      '/auth/change-password',
      data: {
        'currentPassword': currentPassword,
        'newPassword':     newPassword,
      },
    );
  }
}
