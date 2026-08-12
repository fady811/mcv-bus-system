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
 *   - staleTime: 30 s — data served from cache for 30 s after it arrives.
 *     Navigating back to a page within 30 s shows real content immediately
 *     (isLoading: false, data present) with a background refetch happening
 *     silently. After 30 s the next mount triggers a fresh fetch and shows
 *     the page's own skeleton while waiting.
 *   - gcTime: 5 min — keep unused cache entries in memory for 5 min so a
 *     quick back-navigation within that window is still instant.
 *   - Never use refetchInterval for live trip data — use SignalR (hard rule).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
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
