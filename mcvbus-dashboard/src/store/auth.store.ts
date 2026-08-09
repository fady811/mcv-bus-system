/**
 * Auth store — Zustand.
 *
 * ACCESS TOKEN LIVES HERE IN MEMORY ONLY. Never put it in localStorage.
 * Refresh token goes in localStorage under REFRESH_TOKEN_KEY.
 * On hard refresh the access token is gone → the Axios interceptor will
 * attempt a silent refresh using the stored refresh token before giving up.
 */
import { create } from 'zustand'
import type { UserProfile } from '@/types/api.types'
import { REFRESH_TOKEN_KEY } from '@/lib/constants'

interface AuthState {
  user: UserProfile | null
  accessToken: string | null

  /** Called after login or a successful token refresh */
  setTokens: (accessToken: string, refreshToken: string, user: UserProfile) => void

  /** Called on logout or 401 refresh failure */
  clearAuth: () => void

  /** Replace access token in memory (after silent refresh) */
  setAccessToken: (token: string) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,

  setTokens(accessToken, refreshToken, user) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
    set({ accessToken, user })
  },

  clearAuth() {
    localStorage.removeItem(REFRESH_TOKEN_KEY)
    set({ accessToken: null, user: null })
  },

  setAccessToken(token) {
    set({ accessToken: token })
  },
}))
