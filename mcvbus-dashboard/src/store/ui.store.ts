/**
 * UI store — Zustand.
 *
 * Cross-tree UI state only. Never cache server data here — use React Query.
 * SignalR-pushed counts live here because they arrive out-of-band from the
 * HTTP layer and must be available everywhere without a query overhead.
 */
import { create } from 'zustand'

export interface ToastAlert {
  id: string
  title: string
  description?: string
  variant?: 'default' | 'destructive' | 'success'
}

interface UiState {
  /** Toast queue managed by the toast system */
  alerts: ToastAlert[]
  addAlert: (alert: Omit<ToastAlert, 'id'>) => void
  removeAlert: (id: string) => void

  /** Pending-requests badge — incremented/decremented by SignalR events */
  pendingRequestsCount: number
  setPendingRequestsCount: (n: number) => void
  incrementPendingRequests: () => void
  decrementPendingRequests: () => void

  /** Unread notifications badge — maintained by SignalR + read actions */
  unreadNotificationsCount: number
  setUnreadNotificationsCount: (n: number) => void

  /**
   * KPI snapshot updated by SignalR events between React Query refetches.
   * These provide immediate feedback before the next dashboard/summary poll.
   */
  activeTripsCount: number
  openIncidentsCount: number
  incrementActiveTrips: () => void
  decrementActiveTrips: () => void
  incrementOpenIncidents: () => void
  decrementOpenIncidents: () => void

  /** True when SignalR hub is disconnected */
  signalROffline: boolean
  setSignalROffline: (v: boolean) => void

  /**
   * Rate-limit banner — set by the Axios interceptor when a 429 arrives.
   * `retryAfterSeconds` counts down to 0, then auto-clears.
   */
  rateLimitedUntil: number | null  // epoch ms when the ban expires
  setRateLimit: (retryAfterSeconds: number) => void
  clearRateLimit: () => void
}

let alertIdCounter = 0

export const useUiStore = create<UiState>((set) => ({
  alerts: [],
  addAlert(alert) {
    const id = String(++alertIdCounter)
    set((s) => ({ alerts: [...s.alerts, { ...alert, id }] }))
  },
  removeAlert(id) {
    set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) }))
  },

  pendingRequestsCount: 0,
  setPendingRequestsCount(n) {
    set({ pendingRequestsCount: n })
  },
  incrementPendingRequests() {
    set((s) => ({ pendingRequestsCount: s.pendingRequestsCount + 1 }))
  },
  decrementPendingRequests() {
    set((s) => ({ pendingRequestsCount: Math.max(0, s.pendingRequestsCount - 1) }))
  },

  unreadNotificationsCount: 0,
  setUnreadNotificationsCount(n) {
    set({ unreadNotificationsCount: n })
  },

  activeTripsCount: 0,
  openIncidentsCount: 0,
  incrementActiveTrips() {
    set((s) => ({ activeTripsCount: s.activeTripsCount + 1 }))
  },
  decrementActiveTrips() {
    set((s) => ({ activeTripsCount: Math.max(0, s.activeTripsCount - 1) }))
  },
  incrementOpenIncidents() {
    set((s) => ({ openIncidentsCount: s.openIncidentsCount + 1 }))
  },
  decrementOpenIncidents() {
    set((s) => ({ openIncidentsCount: Math.max(0, s.openIncidentsCount - 1) }))
  },

  signalROffline: false,
  setSignalROffline(v) {
    set({ signalROffline: v })
  },

  rateLimitedUntil: null,
  setRateLimit(retryAfterSeconds) {
    set({ rateLimitedUntil: Date.now() + retryAfterSeconds * 1000 })
  },
  clearRateLimit() {
    set({ rateLimitedUntil: null })
  },
}))
