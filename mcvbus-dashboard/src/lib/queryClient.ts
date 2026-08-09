import { QueryClient } from '@tanstack/react-query'

/**
 * Singleton QueryClient.
 *
 * Retry policy:
 *   - Never retry 401 (auth expired — interceptor handles refresh/redirect)
 *   - Never retry 403 (permission denied — no point retrying)
 *   - Never retry 404 or 409 (not transient)
 *   - Retry once on everything else (network blip, 5xx)
 *
 * Cache:
 *   - staleTime: 0  — data is considered stale immediately (re-fetch on remount)
 *   - gcTime: 5 min — keep in memory while unused
 *   - Never use refetchInterval for live trip data — use SignalR (hard rule)
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: 5 * 60 * 1000,
      retry: (failureCount, error) => {
        const status = (error as { response?: { status?: number } })?.response?.status
        if (status === 401 || status === 403 || status === 404 || status === 409) {
          return false
        }
        return failureCount < 1
      },
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: false,
    },
  },
})
