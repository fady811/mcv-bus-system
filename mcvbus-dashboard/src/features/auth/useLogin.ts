import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/api/auth.api'
import { useAuthStore } from '@/store/auth.store'
import type { LoginRequest } from '@/types/api.types'

/**
 * Login mutation hook.
 *
 * Success flow:
 *   1. Store access token in Zustand (memory only) + refresh token in localStorage.
 *   2. Navigate to /dashboard.
 *      → AppLayout mounts → SignalRProvider connects + invokes SubscribeToAdminFeed.
 *
 * Error handling is intentionally left to the calling component so it can set
 * react-hook-form field errors with the specific API error code.
 *
 * Role guard: backend accepts any valid credentials, but the dashboard is
 * Admin/SuperAdmin only. Drivers/Employees are rejected client-side.
 */
export function useLogin() {
  const navigate = useNavigate()
  const { setTokens } = useAuthStore()

  const mutation = useMutation({
    mutationFn: (body: LoginRequest) => authApi.login(body),
    onSuccess(data) {
      // Role guard — only Admins may use this dashboard
      if (data.user.role !== 'Admin' && data.user.role !== 'SuperAdmin') {
        // Caller must check mutation.data?.user.role after isPending goes false.
        // We still return here without storing tokens — the form component
        // detects the wrong role via mutation.data and shows an error.
        return
      }
      setTokens(data.accessToken, data.refreshToken, data.user)
      navigate('/dashboard', { replace: true })
    },
  })

  return mutation
}
