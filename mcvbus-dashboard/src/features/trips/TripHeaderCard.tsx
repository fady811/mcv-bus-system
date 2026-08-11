/** TripHeaderCard — driver, bus plate, route, large status chip, delay badge. */
import { Link } from 'react-router-dom'
import { GlassCard } from '@/components/shared/GlassCard'
import { StatusChip } from '@/components/shared/StatusChip'
import { TripStatus } from '@/types/enums'
import type { TripDetail } from '@/types/api.types'

interface TripHeaderCardProps {
  trip: TripDetail
}

/** Minutes between actualStart (or now, if still running) and scheduledStart. */
function delayMinutes(trip: TripDetail): number | null {
  if (trip.status === TripStatus.Scheduled || trip.status === TripStatus.Cancelled) return null
  const started = trip.actualStart ? new Date(trip.actualStart) : new Date()
  const scheduled = new Date(trip.scheduledStart)
  return Math.round((started.getTime() - scheduled.getTime()) / 60_000)
}

export function TripHeaderCard({ trip }: TripHeaderCardProps) {
  const delay = delayMinutes(trip)

  return (
    <GlassCard className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{trip.routeName}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {trip.driverName} · {trip.busPlate} · {new Date(trip.scheduledStart).toLocaleString()}
        </p>
        {trip.replacedTripId !== null && (
          // This trip is a replacement — replacedTripId points back to the
          // original trip it replaced (see POST /trips/{id}/replace).
          <Link
            to={`/trips/${trip.replacedTripId}`}
            className="mt-1 inline-block text-xs text-primary hover:underline"
          >
            Replaces trip #{trip.replacedTripId} →
          </Link>
        )}
      </div>

      <div className="flex items-center gap-3">
        {delay !== null && (
          <span
            className={
              delay > 0
                ? 'rounded-full bg-red-500/15 px-3 py-1 text-sm font-medium text-red-400'
                : 'rounded-full bg-green-500/15 px-3 py-1 text-sm font-medium text-green-400'
            }
          >
            {delay > 0 ? `+${delay} min` : `${delay} min`}
          </span>
        )}
        <div className="text-base">
          <StatusChip variant="trip" status={trip.status} />
        </div>
      </div>
    </GlassCard>
  )
}
