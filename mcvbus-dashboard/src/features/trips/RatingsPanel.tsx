/**
 * RatingsPanel — average trip + driver rating (stars), a distribution of
 * trip-rating star counts, and a scrollable comments list.
 *
 * The distribution is computed client-side from the fetched comments —
 * GET /trips/{id}/ratings (TripRatingsDto) only returns averages + a comment
 * list, no server-side distribution (that field only exists on the separate
 * driver rating-summary endpoint used in Phase 8 reports). Counting the
 * ratings already on hand is a fair derived view, not fabricated data.
 */
import { useQuery } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { GlassCard } from '@/components/shared/GlassCard'
import { Skeleton } from '@/components/ui/skeleton'
import { tripsApi } from '@/api/trips.api'
import { cn } from '@/lib/utils'

interface RatingsPanelProps {
  tripId: number
}

function StarRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-2xl font-bold tabular-nums text-foreground">{value.toFixed(1)}</span>
      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

export function RatingsPanel({ tripId }: RatingsPanelProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['trips', tripId, 'ratings'],
    queryFn: () => tripsApi.getRatings(tripId),
  })

  if (isLoading) {
    return (
      <GlassCard className="space-y-3 p-5">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-16 w-full" />
      </GlassCard>
    )
  }

  if (!data || data.totalRatings === 0) {
    return (
      <GlassCard className="p-5 text-sm text-muted-foreground">No ratings submitted yet.</GlassCard>
    )
  }

  // Bucket 1–5 star trip ratings from the comments already fetched.
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: data.comments.filter((c) => Math.round(c.tripRating) === star).length,
  }))
  const maxCount = Math.max(1, ...distribution.map((d) => d.count))

  return (
    <GlassCard className="space-y-4 p-5">
      <h2 className="text-sm font-semibold text-foreground">Ratings</h2>

      <div className="flex flex-wrap gap-6">
        <StarRow label={`Trip · ${data.totalRatings} rating${data.totalRatings === 1 ? '' : 's'}`} value={data.averageTripRating} />
        <StarRow label="Driver" value={data.averageDriverRating} />
      </div>

      <div className="space-y-1">
        {distribution.map((d) => (
          <div key={d.star} className="flex items-center gap-2 text-xs">
            <span className="w-3 text-muted-foreground">{d.star}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
              <div
                className={cn('h-full rounded-full bg-amber-400')}
                style={{ width: `${(d.count / maxCount) * 100}%` }}
              />
            </div>
            <span className="w-5 text-right tabular-nums text-muted-foreground">{d.count}</span>
          </div>
        ))}
      </div>

      {data.comments.length > 0 && (
        <div className="max-h-56 space-y-2 overflow-y-auto border-t border-border pt-3">
          {data.comments
            .filter((c) => c.comment)
            .map((c, i) => (
              <div key={i} className="rounded-lg bg-white/5 p-2.5 text-xs">
                <div className="mb-1 flex items-center gap-1 text-amber-400">
                  {Array.from({ length: Math.round(c.tripRating) }).map((_, j) => (
                    <Star key={j} className="h-3 w-3 fill-current" />
                  ))}
                </div>
                <p className="text-muted-foreground">{c.comment}</p>
              </div>
            ))}
        </div>
      )}
    </GlassCard>
  )
}
