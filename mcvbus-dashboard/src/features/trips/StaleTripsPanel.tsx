/** StaleTripsPanel — collapsible panel above the trips table (GET /trips/stale). */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, Eye } from 'lucide-react'
import { GlassCard } from '@/components/shared/GlassCard'
import { LivePulseRing } from '@/components/shared/LivePulseRing'
import { Button } from '@/components/ui/button'
import { tripsApi } from '@/api/trips.api'
import { cn } from '@/lib/utils'

interface StaleTripsPanelProps {
  onForceEnd: (tripId: number, label: string) => void
}

export function StaleTripsPanel({ onForceEnd }: StaleTripsPanelProps) {
  const [open, setOpen] = useState(true)
  const navigate = useNavigate()

  const { data: staleTrips = [] } = useQuery({
    queryKey: ['trips', 'stale'],
    queryFn: tripsApi.stale,
    // Not live data in the SignalR sense — trips go stale server-side on a
    // timer, so a modest poll (rather than push) keeps this panel current.
    refetchInterval: 30_000,
  })

  if (staleTrips.length === 0) return null

  return (
    <GlassCard glow="amber" className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
      >
        <LivePulseRing colour="amber" size={16} />
        <span className="text-sm font-medium text-foreground">
          {staleTrips.length} stale trip{staleTrips.length === 1 ? '' : 's'} — signal lost
        </span>
        <ChevronDown className={cn('ml-auto h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="divide-y divide-border border-t border-border">
          {staleTrips.map((trip) => (
            <div key={trip.tripId} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <span className="flex-1 truncate text-foreground">{trip.routeName}</span>
              <span className="w-32 truncate text-muted-foreground">{trip.driverName}</span>
              <span className="w-28 truncate text-xs text-muted-foreground">{trip.busPlate}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => navigate(`/trips/${trip.tripId}`)}
                aria-label="View trip"
              >
                <Eye className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => onForceEnd(trip.tripId, `${trip.routeName} — ${trip.driverName}`)}
              >
                Force End
              </Button>
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  )
}
