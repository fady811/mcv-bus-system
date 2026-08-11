/**
 * StopTimeline — vertical stepper of stop arrivals for a trip.
 *
 * NOT WIRED TO A LIVE ENDPOINT: `GET /trips/{id}/arrivals` and
 * `GET /trips/{id}/eta` don't exist on the backend yet — confirmed against
 * TripsController, matching Dashboard_Tasks.md's own "⚠ backend Phase 7 —
 * not yet available" flag. Calling them would just 404 on every load, so
 * this renders a placeholder instead of a broken network request.
 *
 * When Phase 7 ships: swap the placeholder below for a useQuery against
 * tripsApi.getArrivals(tripId) (add that call once the endpoint exists),
 * and wire the StopArrived/EtaUpdated SignalR handlers already registered
 * in TripDetailPage to invalidate/patch that query — they're set up to do
 * so already, just currently invalidating a query key nothing subscribes to.
 */
import { Clock } from 'lucide-react'
import { GlassCard } from '@/components/shared/GlassCard'

export function StopTimeline() {
  return (
    <GlassCard className="flex flex-col items-center gap-2 p-8 text-center">
      <Clock className="h-6 w-6 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">Stop-by-stop tracking coming soon</p>
      <p className="max-w-sm text-xs text-muted-foreground">
        Per-stop arrival times and live ETAs will appear here once the backend's arrivals/ETA
        endpoints ship.
      </p>
    </GlassCard>
  )
}
