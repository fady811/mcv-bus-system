/**
 * SignalRProvider — holds the HubConnection and registers all event handlers.
 *
 * DEFERRED: The backend SignalR hub is not yet implemented (Phase 6 backend).
 * This provider is fully built so Phase 6 frontend can connect without rework.
 * The connection attempt will fail gracefully (retry with back-off), and
 * `signalROffline` in the UI store will be set to `true` until it connects.
 *
 * JWT strategy: `accessTokenFactory` query string — NEVER Authorization header
 * (the header is not forwarded by browser WebSocket upgrade requests).
 *
 * Reconnect back-off: 0, 2 s, 5 s, 10 s, 30 s.
 * On reconnect: re-invoke `SubscribeToAdminFeed` and invalidate live queries
 * to fill the gap (SignalR does not replay missed events).
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react'
import * as signalR from '@microsoft/signalr'
import { HUB_URL } from '@/lib/constants'
import { useAuthStore } from '@/store/auth.store'
import { useUiStore } from '@/store/ui.store'
import { queryClient } from '@/lib/queryClient'

// ── Context ───────────────────────────────────────────────────────────────

interface SignalRContextValue {
  connection: signalR.HubConnection | null
}

const SignalRContext = createContext<SignalRContextValue>({ connection: null })

export function useSignalR() {
  return useContext(SignalRContext)
}

// ── Event payload types ───────────────────────────────────────────────────

interface DelayAlertPayload {
  tripId: number
  routeName: string
  delayMinutes: number
  stopName: string
}

interface IncidentReportedPayload {
  incidentId: number
  tripId: number
  routeName: string
  incidentType: number
  severity: number
  description: string | null
}

interface TripStartedPayload {
  tripId: number
  routeName: string
  driverName: string
  busPlate: string
}

interface TripEndedPayload {
  tripId: number
  actualEnd: string
}

interface TripStalePayload {
  tripId: number
  routeName: string
  lastSeenAt: string
}

interface TripAutoClosedPayload {
  tripId: number
  closedAt: string
}

interface RequestSubmittedPayload {
  requestId: number
  employeeName: string
  requestType: string
  targetDate: string
}

interface LocationUpdatedPayload {
  tripId: number
  latitude: number
  longitude: number
  speed: number | null
  heading: number | null
  recordedAt: string
}

interface GeofenceEnteredPayload {
  tripId: number
  stopId: number
  stopName: string
  enteredAt: string
}

interface GeofenceLeftPayload {
  tripId: number
  stopId: number
  stopName: string
  leftAt: string
}

interface NotificationReceivedPayload {
  notificationId: number
  title: string
  body: string
  relatedEntityType: string | null
  relatedEntityId: number | null
}

// ── Provider ──────────────────────────────────────────────────────────────

export function SignalRProvider({ children }: { children: ReactNode }) {
  const connectionRef = useRef<signalR.HubConnection | null>(null)
  const accessToken = useAuthStore((s) => s.accessToken)
  const { addAlert, setSignalROffline, setPendingRequestsCount, unreadNotificationsCount, setUnreadNotificationsCount } =
    useUiStore()

  useEffect(() => {
    // Only connect when authenticated
    if (!accessToken) return

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL, {
        // JWT via query string — browser WebSocket upgrade drops custom headers
        accessTokenFactory: () => useAuthStore.getState().accessToken ?? '',
        transport: signalR.HttpTransportType.WebSockets,
        skipNegotiation: true,
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(
        import.meta.env.DEV
          ? signalR.LogLevel.Warning
          : signalR.LogLevel.None,
      )
      .build()

    connectionRef.current = connection

    // ── Event handlers ─────────────────────────────────────────────────

    connection.on('DelayAlert', (payload: DelayAlertPayload) => {
      addAlert({
        title: `Delay — ${payload.routeName}`,
        description: `${payload.delayMinutes} min delay at ${payload.stopName}`,
        variant: 'default',
      })
      // Invalidate live map so delay colour updates
      queryClient.invalidateQueries({ queryKey: ['trips', 'live'] })
    })

    connection.on('IncidentReported', (payload: IncidentReportedPayload) => {
      addAlert({
        title: `Incident — ${payload.routeName}`,
        description: payload.description ?? `Severity ${payload.severity}`,
        variant: 'destructive',
      })
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] })
    })

    connection.on('TripStarted', (payload: TripStartedPayload) => {
      addAlert({
        title: `Trip started`,
        description: `${payload.routeName} — ${payload.busPlate}`,
        variant: 'default',
      })
      queryClient.invalidateQueries({ queryKey: ['trips', 'live'] })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] })
    })

    connection.on('TripEnded', (_payload: TripEndedPayload) => {
      queryClient.invalidateQueries({ queryKey: ['trips', 'live'] })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] })
    })

    connection.on('TripStale', (payload: TripStalePayload) => {
      addAlert({
        title: `Signal lost — ${payload.routeName}`,
        description: `Last seen ${payload.lastSeenAt}`,
        variant: 'default',
      })
      // Broad 'trips' invalidation (not just 'live') so the Trips list page
      // status chip and StaleTripsPanel (queryKey ['trips','stale']) also
      // refresh — both are siblings of 'live' under the 'trips' prefix.
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    })

    connection.on('TripAutoClosed', (_payload: TripAutoClosedPayload) => {
      addAlert({
        title: 'Trip auto-closed',
        description: 'Trip was auto-closed due to signal loss.',
        variant: 'default',
      })
      queryClient.invalidateQueries({ queryKey: ['trips', 'live'] })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] })
    })

    connection.on('RequestSubmitted', (payload: RequestSubmittedPayload) => {
      addAlert({
        title: `New ${payload.requestType} request`,
        description: `From ${payload.employeeName} on ${payload.targetDate}`,
        variant: 'default',
      })
      // Increment pending count without a round-trip
      const current = useUiStore.getState().pendingRequestsCount
      setPendingRequestsCount(current + 1)
      queryClient.invalidateQueries({ queryKey: ['requests'] })
      queryClient.invalidateQueries({ queryKey: ['requests', 'pending-count'] })
    })

    connection.on('LocationUpdated', (payload: LocationUpdatedPayload) => {
      // Direct cache update for low-latency live map — no extra HTTP round trip
      queryClient.setQueryData(
        ['trips', 'live'],
        (old: Array<{ tripId: number; latestPosition: unknown }> | undefined) =>
          old?.map((t) =>
            t.tripId === payload.tripId
              ? { ...t, latestPosition: { ...payload } }
              : t,
          ) ?? old,
      )
    })

    connection.on('GeofenceEntered', (payload: GeofenceEnteredPayload) => {
      queryClient.invalidateQueries({ queryKey: ['trips', payload.tripId, 'stops'] })
    })

    connection.on('GeofenceLeft', (payload: GeofenceLeftPayload) => {
      queryClient.invalidateQueries({ queryKey: ['trips', payload.tripId, 'stops'] })
    })

    connection.on('NotificationReceived', (_payload: NotificationReceivedPayload) => {
      setUnreadNotificationsCount(unreadNotificationsCount + 1)
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    })

    // ── Lifecycle ──────────────────────────────────────────────────────

    connection.onreconnected(async () => {
      setSignalROffline(false)
      try {
        await connection.invoke('SubscribeToAdminFeed')
      } catch {
        // Hub might not have the method yet (deferred)
      }
      // Fill missed events
      queryClient.invalidateQueries({ queryKey: ['trips', 'live'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] })
    })

    connection.onreconnecting(() => {
      setSignalROffline(true)
    })

    connection.onclose(() => {
      setSignalROffline(true)
    })

    async function start() {
      try {
        await connection.start()
        setSignalROffline(false)
        try {
          await connection.invoke('SubscribeToAdminFeed')
        } catch {
          // Hub not built yet — connecting succeeds once backend implements it
        }
      } catch {
        // Graceful degradation: hub not available yet (deferred backend)
        setSignalROffline(true)
      }
    }

    const startPromise = start()

    return () => {
      connectionRef.current = null
      // Never call stop() while start() is still in flight — the SignalR
      // client logs "Failed to start the HttpConnection before stop() was
      // called" and can leave the socket in a bad state. This race fires
      // on every dev-mode load because React 18 StrictMode mounts, cleans
      // up, then re-mounts each effect once. start() above always settles
      // (it catches internally) so waiting for it before stopping is safe.
      void startPromise.then(() => connection.stop())
    }
  }, [accessToken]) // restart connection when token changes (login/logout)

  return (
    <SignalRContext.Provider value={{ connection: connectionRef.current }}>
      {children}
    </SignalRContext.Provider>
  )
}
