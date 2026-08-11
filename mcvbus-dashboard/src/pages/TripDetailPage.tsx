/** Phase 5 — Trip detail: live map, stop arrivals, attendance, ratings */
import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { AxiosError } from 'axios'
import { AlertTriangle, CheckCircle2, Pencil, Square, Bus as BusIcon, X } from 'lucide-react'
import { GlassCard } from '@/components/shared/GlassCard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { TripHeaderCard } from '@/features/trips/TripHeaderCard'
import { TripMap } from '@/features/trips/TripMap'
import { StopTimeline } from '@/features/trips/StopTimeline'
import { AttendanceTable } from '@/features/trips/AttendanceTable'
import { RatingsPanel } from '@/features/trips/RatingsPanel'
import { ForceEndModal } from '@/features/trips/ForceEndModal'
import { ReplaceBusModal } from '@/features/trips/ReplaceBusModal'
import { EditTripModal } from '@/features/trips/EditTripModal'
import { useSignalR } from '@/components/shared/SignalRProvider'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS } from '@/lib/constants'
import { tripsApi } from '@/api/trips.api'
import { TripStatus } from '@/types/enums'
import type { ApiError } from '@/types/api.types'

interface LocationUpdatedPayload {
  tripId: number
  latitude: number
  longitude: number
  speed: number | null
  heading: number | null
  recordedAt: string
}
interface TripEndedPayload {
  tripId: number
  actualEnd: string
}
interface TripReplacedPayload {
  originalTripId: number
  newTripId: number
  reason: string
}
interface TripStalePayload {
  tripId: number
  lastSeenAt: string
}

type Banner =
  | { type: 'ended'; actualEnd: string }
  | { type: 'replaced'; newTripId: number; reason: string }
  | { type: 'stale'; lastSeenAt: string }

export default function TripDetailPage() {
  const { id } = useParams<{ id: string }>()
  const tripId = Number(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { connection } = useSignalR()
  const { can } = usePermission()
  const canSchedule = can(PERMISSIONS.ScheduleTrips)
  const canHandleIncidents = can(PERMISSIONS.HandleIncidents)

  const [livePosition, setLivePosition] = useState<{ latitude: number; longitude: number; heading?: number | null } | null>(null)
  const [banner, setBanner] = useState<Banner | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [forceEndOpen, setForceEndOpen] = useState(false)
  const [replaceOpen, setReplaceOpen] = useState(false)

  const { data: trip, isLoading, error } = useQuery({
    queryKey: ['trips', tripId],
    queryFn: () => tripsApi.getById(tripId),
    enabled: Number.isFinite(tripId),
  })

  // ── Per-trip SignalR subscription — subscribe on mount, unsubscribe on
  // unmount (React_Standards.md §9). Handlers are named functions so the
  // exact same reference can be passed to both .on and .off; using an
  // anonymous arrow in .off would silently fail to remove the listener.
  useEffect(() => {
    if (!connection || !Number.isFinite(tripId)) return

    function onLocationUpdated(payload: LocationUpdatedPayload) {
      if (payload.tripId !== tripId) return
      setLivePosition({ latitude: payload.latitude, longitude: payload.longitude, heading: payload.heading })
    }
    function onStopArrived() {
      // No live arrivals query to invalidate yet — see StopTimeline's header
      // comment. Wiring stays here so Phase 7 only needs to add the query.
      queryClient.invalidateQueries({ queryKey: ['trips', tripId, 'arrivals'] })
    }
    function onEtaUpdated() {
      queryClient.invalidateQueries({ queryKey: ['trips', tripId, 'eta'] })
    }
    function onTripEnded(payload: TripEndedPayload) {
      if (payload.tripId !== tripId) return
      setBanner({ type: 'ended', actualEnd: payload.actualEnd })
      queryClient.invalidateQueries({ queryKey: ['trips', tripId] })
    }
    function onTripReplaced(payload: TripReplacedPayload) {
      if (payload.originalTripId !== tripId && payload.newTripId !== tripId) return
      if (payload.originalTripId === tripId) {
        setBanner({ type: 'replaced', newTripId: payload.newTripId, reason: payload.reason })
      }
      queryClient.invalidateQueries({ queryKey: ['trips', tripId] })
    }
    function onTripStale(payload: TripStalePayload) {
      if (payload.tripId !== tripId) return
      setBanner({ type: 'stale', lastSeenAt: payload.lastSeenAt })
    }

    connection.invoke('SubscribeToTrip', tripId).catch(() => {
      // Hub rejects if the caller isn't authorised for this trip — harmless
      // for an admin with ViewLiveMap, which is required just to load this page.
    })
    connection.on('LocationUpdated', onLocationUpdated)
    connection.on('StopArrived', onStopArrived)
    connection.on('EtaUpdated', onEtaUpdated)
    connection.on('TripEnded', onTripEnded)
    connection.on('TripReplaced', onTripReplaced)
    connection.on('TripStale', onTripStale)

    return () => {
      connection.off('LocationUpdated', onLocationUpdated)
      connection.off('StopArrived', onStopArrived)
      connection.off('EtaUpdated', onEtaUpdated)
      connection.off('TripEnded', onTripEnded)
      connection.off('TripReplaced', onTripReplaced)
      connection.off('TripStale', onTripStale)
      void connection.invoke('UnsubscribeFromTrip', tripId).catch(() => {})
    }
  }, [connection, tripId, queryClient])

  if (!Number.isFinite(tripId)) {
    return <PageError message="Invalid trip." />
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (error || !trip) {
    const status = (error as AxiosError<ApiError>)?.response?.status
    return <PageError message={status === 404 ? 'Trip not found.' : 'Failed to load this trip.'} />
  }

  const canForceEnd = canSchedule && (trip.status === TripStatus.InProgress || trip.status === TripStatus.Stale)
  const canReplace = canHandleIncidents && (trip.status === TripStatus.InProgress || trip.status === TripStatus.Stale)
  const canEdit = canSchedule && trip.status === TripStatus.Scheduled

  return (
    <div className="space-y-6">
      {banner && <TripBanner banner={banner} onDismiss={() => setBanner(null)} />}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <TripHeaderCard trip={trip} />
        <div className="flex gap-2">
          {canEdit && (
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-1.5 h-4 w-4" />
              Edit
            </Button>
          )}
          {canReplace && (
            <Button variant="outline" onClick={() => setReplaceOpen(true)}>
              <BusIcon className="mr-1.5 h-4 w-4" />
              Dispatch Backup Bus
            </Button>
          )}
          {canForceEnd && (
            <Button variant="destructive" onClick={() => setForceEndOpen(true)}>
              <Square className="mr-1.5 h-4 w-4" />
              Force End
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="h-[420px] xl:col-span-2">
          <TripMap tripId={trip.tripId} routeId={trip.routeId} status={trip.status} livePosition={livePosition} />
        </div>
        <div className="space-y-6">
          <RatingsPanel tripId={trip.tripId} />
        </div>
      </div>

      <StopTimeline />

      <AttendanceTable tripId={trip.tripId} />

      {canEdit && <EditTripModal open={editOpen} onOpenChange={setEditOpen} trip={trip} />}
      {canForceEnd && (
        <ForceEndModal
          open={forceEndOpen}
          onOpenChange={setForceEndOpen}
          tripId={trip.tripId}
          tripLabel={`${trip.routeName} — ${trip.driverName}`}
        />
      )}
      {canReplace && (
        <ReplaceBusModal open={replaceOpen} onOpenChange={setReplaceOpen} tripId={trip.tripId} />
      )}

      <div className="pt-2">
        <button
          onClick={() => navigate('/trips')}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          ← Back to trips
        </button>
      </div>
    </div>
  )
}

function TripBanner({ banner, onDismiss }: { banner: Banner; onDismiss: () => void }) {
  if (banner.type === 'ended') {
    return (
      <GlassCard glow="green" className="flex items-center gap-3 p-4">
        <CheckCircle2 className="h-5 w-5 text-green-400" />
        <p className="flex-1 text-sm text-foreground">
          Trip ended at {new Date(banner.actualEnd).toLocaleString()}.
        </p>
        <button onClick={onDismiss} aria-label="Dismiss">
          <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
        </button>
      </GlassCard>
    )
  }
  if (banner.type === 'replaced') {
    return (
      <GlassCard glow="amber" className="flex items-center gap-3 p-4">
        <BusIcon className="h-5 w-5 text-amber-400" />
        <p className="flex-1 text-sm text-foreground">
          A replacement bus was dispatched ({banner.reason}).{' '}
          <Link to={`/trips/${banner.newTripId}`} className="text-primary hover:underline">
            View replacement trip →
          </Link>
        </p>
        <button onClick={onDismiss} aria-label="Dismiss">
          <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
        </button>
      </GlassCard>
    )
  }
  return (
    <GlassCard glow="amber" className="flex items-center gap-3 p-4">
      <AlertTriangle className="h-5 w-5 text-amber-400" />
      <p className="flex-1 text-sm text-foreground">
        Signal lost — last seen {new Date(banner.lastSeenAt).toLocaleString()}.
      </p>
      <button onClick={onDismiss} aria-label="Dismiss">
        <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
      </button>
    </GlassCard>
  )
}

function PageError({ message }: { message: string }) {
  return (
    <GlassCard className="p-8 text-center text-sm text-muted-foreground">{message}</GlassCard>
  )
}
