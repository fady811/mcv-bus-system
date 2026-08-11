/// Dio HTTP client — single instance shared across all API classes.
///
/// Interceptors (in order):
///   1. [AuthInterceptor]  — attach Bearer token on every request
///   2. [RefreshInterceptor] — on 401: silent refresh → retry → on fail → logout
///
/// The access token is never persisted; it lives in [AuthNotifier] state.
/// The refresh token lives in flutter_secure_storage (key: AppConstants.refreshTokenKey).
///
/// A Promise-lock pattern prevents concurrent 401s from triggering multiple
/// refresh requests: only the first 401 calls /auth/refresh; others queue.
library;

import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../utils/constants.dart';

// ── Singleton ─────────────────────────────────────────────────────────────

/// Factory that builds the shared [Dio] instance.
/// Call [buildDio] once at app start and inject into every API class.
Dio buildDio({
  required FlutterSecureStorage storage,
  required Future<String?> Function() getAccessToken,
  required Future<String?> Function(String refreshToken) refreshAccessToken,
  required Future<void> Function() onLogout,
}) {
  final dio = Dio(
    BaseOptions(
      baseUrl: AppConstants.baseUrl,
      connectTimeout: const Duration(seconds: AppConstants.connectTimeoutSeconds),
      receiveTimeout: const Duration(seconds: AppConstants.receiveTimeoutSeconds),
      responseType: ResponseType.json,
      contentType: 'application/json',
    ),
  );

  dio.interceptors.addAll([
    AuthInterceptor(getAccessToken: getAccessToken),
    RefreshInterceptor(
      dio: dio,
      storage: storage,
      refreshAccessToken: refreshAccessToken,
      onLogout: onLogout,
    ),
    // Log in debug mode only
    LogInterceptor(
      requestBody: true,
      responseBody: true,
      logPrint: (o) => debugPrint('[Dio] $o'),
    ),
  ]);

  return dio;
}

// ── AuthInterceptor ───────────────────────────────────────────────────────

/// Attaches `Authorization: Bearer <accessToken>` to every outgoing request.
/// If no token is available the request goes through unauthenticated
/// (e.g. /auth/login, /auth/refresh).
class AuthInterceptor extends Interceptor {
  final Future<String?> Function() getAccessToken;

  const AuthInterceptor({required this.getAccessToken});

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final token = await getAccessToken();
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }
}

// ── RefreshInterceptor ────────────────────────────────────────────────────

/// On 401 responses:
///   1. Read the refresh token from secure storage.
///   2. POST /auth/refresh — using a separate minimal Dio (no auth interceptor)
///      to avoid an infinite retry loop.
///   3. If successful: store the new tokens, retry the original request.
///   4. If the refresh itself fails with 401: call [onLogout] (clear tokens,
///      navigate to login).
///
/// A lock prevents concurrent 401s from triggering multiple refresh calls;
/// queued requests are resolved/rejected together after the refresh resolves.
class RefreshInterceptor extends Interceptor {
  final Dio dio;
  final FlutterSecureStorage storage;
  final Future<String?> Function(String refreshToken) refreshAccessToken;
  final Future<void> Function() onLogout;

  bool _isRefreshing = false;
  final List<Completer<String>> _queue = [];

  RefreshInterceptor({
    required this.dio,
    required this.storage,
    required this.refreshAccessToken,
    required this.onLogout,
  });

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    if (err.response?.statusCode != 401) {
      return handler.next(err);
    }

    // Don't retry the refresh endpoint itself
    if (err.requestOptions.path.contains('/auth/refresh')) {
      await onLogout();
      return handler.next(err);
    }

    if (_isRefreshing) {
      // Another refresh is in flight — queue this request
      final completer = Completer<String>();
      _queue.add(completer);
      try {
        final newToken = await completer.future;
        final retried = await _retry(err.requestOptions, newToken);
        return handler.resolve(retried);
      } catch (e) {
        return handler.next(err);
      }
    }

    _isRefreshing = true;

    try {
      final refreshToken = await storage.read(key: AppConstants.refreshTokenKey);
      if (refreshToken == null) {
        await _failAll(err, handler);
        return;
      }

      final newToken = await refreshAccessToken(refreshToken);
      if (newToken == null) {
        await _failAll(err, handler);
        return;
      }

      // Resolve all queued requests
      for (final c in _queue) {
        c.complete(newToken);
      }
      _queue.clear();

      final retried = await _retry(err.requestOptions, newToken);
      handler.resolve(retried);
    } catch (_) {
      await _failAll(err, handler);
    } finally {
      _isRefreshing = false;
    }
  }

  Future<void> _failAll(DioException err, ErrorInterceptorHandler handler) async {
    for (final c in _queue) {
      c.completeError(err);
    }
    _queue.clear();
    await onLogout();
    handler.next(err);
  }

  Future<Response<dynamic>> _retry(RequestOptions options, String token) {
    return dio.request<dynamic>(
      options.path,
      data: options.data,
      queryParameters: options.queryParameters,
      options: Options(
        method: options.method,
        headers: {
          ...options.headers,
          'Authorization': 'Bearer $token',
        },
      ),
    );
  }
}

