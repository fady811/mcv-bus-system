/**
 * Axios singleton with:
 *  - Request interceptor: injects Authorization: Bearer <accessToken>
 *  - Response interceptor: 401 → silent token refresh → retry, with a
 *    Promise-lock so concurrent 401s only fire one refresh call
 *
 * The refresh call uses `refreshClient` (no auth interceptor) to avoid
 * infinite recursion.
 */
import axios, { type AxiosRequestConfig } from 'axios'
import { toast } from 'sonner'
import { API_URL, REFRESH_TOKEN_KEY } from '@/lib/constants'
import { useAuthStore } from '@/store/auth.store'
import { useUiStore } from '@/store/ui.store'
import type { ApiError, RefreshResponse } from '@/types/api.types'
import { API } from '@/lib/constants'

// ── Plain client for refresh calls (no auth interceptor) ──────────────────
const refreshClient = axios.create({ baseURL: API_URL })

// ── Main client ───────────────────────────────────────────────────────────
export const apiClient = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

// ── Promise lock — prevents parallel refresh storms ───────────────────────
let isRefreshing = false
let failedQueue: Array<{
  resolve: (token: string) => void
  reject: (err: unknown) => void
}> = []

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token!)))
  failedQueue = []
}

// ── Request interceptor: attach Bearer token ──────────────────────────────
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ── Response interceptor: 401 → refresh → retry ──────────────────────────
apiClient.interceptors.response.use(
  (res) => res,
  async (error: unknown) => {
    const err = error as {
      config: AxiosRequestConfig & { _retry?: boolean }
      response?: { status?: number }
    }
    const originalRequest = err.config
    const status = err.response?.status

    // ── 403 Forbidden ─────────────────────────────────────────────────────
    if (status === 403) {
      toast.error("You don't have permission for this action")
      return Promise.reject(error)
    }

    // ── 429 Rate Limited ──────────────────────────────────────────────────
    if (status === 429) {
      const retryAfterHeader = (err as { response?: { headers?: Record<string, string> } })
        .response?.headers?.['retry-after']
      const seconds = retryAfterHeader ? parseInt(retryAfterHeader, 10) : 60
      useUiStore.getState().setRateLimit(seconds)
      return Promise.reject(error)
    }

    // ── 500 Internal Server Error ─────────────────────────────────────────
    if (status !== undefined && status >= 500) {
      const apiErr = (err as { response?: { data?: ApiError } }).response?.data
      console.error('[API 500]', apiErr ?? error)
      toast.error(apiErr?.title ?? 'Something went wrong. Please try again.')
      return Promise.reject(error)
    }

    // ── 401 → silent refresh ───────────────────────────────────────────────
    if (status !== 401 || originalRequest._retry) {
      return Promise.reject(error)
    }

    if (isRefreshing) {
      // Queue this request until the in-flight refresh resolves
      return new Promise<unknown>((resolve, reject) => {
        failedQueue.push({
          resolve: (token: string) => {
            if (originalRequest.headers) {
              (originalRequest.headers as Record<string, string>).Authorization = `Bearer ${token}`
            }
            resolve(apiClient(originalRequest))
          },
          reject,
        })
      })
    }

    originalRequest._retry = true
    isRefreshing = true

    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)
    if (!refreshToken) {
      useAuthStore.getState().clearAuth()
      processQueue(new Error('No refresh token'), null)
      isRefreshing = false
      return Promise.reject(error)
    }

    try {
      const { data } = await refreshClient.post<RefreshResponse>(API.AUTH_REFRESH, {
        refreshToken,
      })

      useAuthStore.getState().setTokens(data.accessToken, data.refreshToken, data.user)
      processQueue(null, data.accessToken)

      if (originalRequest.headers) {
        (originalRequest.headers as Record<string, string>).Authorization =
          `Bearer ${data.accessToken}`
      }
      return apiClient(originalRequest)
    } catch (refreshError) {
      useAuthStore.getState().clearAuth()
      processQueue(refreshError, null)
      return Promise.reject(refreshError)
    } finally {
      isRefreshing = false
    }
  },
)
