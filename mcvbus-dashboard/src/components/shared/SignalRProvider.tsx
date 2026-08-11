/**
 * SignalRProvider — holds the HubConnection and registers all event handlers.
 *
 * The backend hub (TrackingHub) has been live since Phase 4 — connects on
 * login, retries with back-off if unreachable (`signalROffline` in the UI
 * store reflects connection state), and every handler here has been
 * verified against real payloads emitted by ITrackingHubContext.cs. A few
 * payload shapes below don't match Dashboard_Tasks.md's documented shape —
 * see the per-payload comments; the backend's actual record definitions won.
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
import { toast } from 'sonner'
import { HUB_URL } from '@/lib/constants'
import { useAuthStore } from '@/store/auth.store'
import { useUiStore } from '@/store/ui.store'
import { queryClient } from '@/lib/queryClient'
import { IncidentType, INCIDENT_TYPE_LABELS } from '@/types/enums'

/**
 * Short beep for severity ≥ 3 incidents — generated with the Web Audio API
 * rather than an audio asset file, so there's nothing to load/fail to load.
 */
function playIncidentAlertBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = 880
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start()
    oscillator.stop(ctx.currentTime + 0.4)
  } catch {
    // Audio isn't critical — browsers that block autoplay/AudioContext
    // without a prior user gesture just silently don't get the beep.
  }
}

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

// Matches ITrackingHubContext.cs's IncidentReportedPayload exactly — verified
// live. Note this does NOT match Dashboard_Tasks.md's documented shape: no
// routeName, no description, and the type field is literally named "type"
// (a string, e.g. "Breakdown"), not "incidentType".
interface IncidentReportedPayload {
  incidentId: number
  tripId: number
  type: string
  severity: 1 | 2 | 3 | 4 | 5
  latitude: number | null
  longitude: number | null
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
  const {
    addAlert,
    setSignalROffline,
    setPendingRequestsCount,
    unreadNotificationsCount,
    setUnreadNotificationsCount,
    incrementOpenIncidents,
  } = useUiStore()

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
      const typeLabel = INCIDENT_TYPE_LABELS[payload.type as IncidentType] ?? payload.type
      const toastMessage = `${typeLabel} — Severity ${payload.severity} (Trip #${payload.tripId})`

      addAlert({
        title: 'Incident reported',
        description: toastMessage,
        variant: 'destructive',
      })
      // Severity colour: ≥4 critical (error/red), 3 high (warning/amber),
      // ≤2 low/medium (default/neutral) — sonner's built-in variant styling.
      if (payload.severity >= 4) toast.error(toastMessage)
      else if (payload.severity === 3) toast.warning(toastMessage)
      else toast(toastMessage)

      if (payload.severity >= 3) playIncidentAlertBeep()

      incrementOpenIncidents()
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
