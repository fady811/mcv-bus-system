/** DriverLookup — search by name/number → driver performance card + rating distribution. */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Star, Search } from 'lucide-react'
import { GlassCard } from '@/components/shared/GlassCard'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { usersApi } from '@/api/users.api'
import { reportsApi } from '@/api/reports.api'
import type { ReportDateRange } from '@/api/reports.api'

export function DriverLookup({ from, to }: ReportDateRange) {
  const [search, setSearch] = useState('')
  const [driverId, setDriverId] = useState<number | null>(null)

  const { data: driverOptions } = useQuery({
    queryKey: ['users', { role: 'Driver', search }],
    queryFn: () => usersApi.list({ role: 'Driver', search: search || undefined, pageSize: 10 }),
    enabled: search.length > 0,
  })

  const { data: report, isLoading: isReportLoading } = useQuery({
    queryKey: ['reports', 'drivers', driverId, { from, to }],
    queryFn: () => reportsApi.getDriverReport(driverId!, { from, to }),
    enabled: driverId !== null,
  })

  const { data: ratingSummary, isLoading: isRatingLoading } = useQuery({
    queryKey: ['drivers', driverId, 'rating-summary', { from, to }],
    queryFn: () => reportsApi.getDriverRatingSummary(driverId!, { from, to }),
    enabled: driverId !== null,
  })

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search driver by name or employee number…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setDriverId(null)
          }}
          className="pl-9"
        />
        {driverOptions && driverOptions.items.length > 0 && driverId === null && (
          <div className="absolute z-10 mt-1 w-full rounded-lg border border-border bg-card shadow-lg">
            {driverOptions.items.map((d) => (
              <button
                key={d.userId}
                onClick={() => {
                  setDriverId(d.userId)
                  setSearch(d.fullName)
                }}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-white/5"
              >
                {d.fullName} <span className="text-xs text-muted-foreground">({d.employeeNumber})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {driverId !== null && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <GlassCard className="space-y-3 p-4">
            <p className="text-sm font-medium text-foreground">Performance</p>
            {isReportLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : report ? (
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Total Trips</p>
                  <p className="text-lg font-semibold text-foreground">{report.totalTrips}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">On-Time Rate</p>
                  <p className="text-lg font-semibold text-foreground">{Math.round(report.onTimeRate * 100)}%</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Avg Delay</p>
                  <p className="text-lg font-semibold text-foreground">{report.averageDelayMinutes.toFixed(1)} min</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Incidents</p>
                  <p className="text-lg font-semibold text-foreground">{report.incidentCount}</p>
                </div>
              </div>
            ) : null}
          </GlassCard>

          <GlassCard className="space-y-3 p-4">
            <p className="text-sm font-medium text-foreground">Rating Distribution</p>
            {isRatingLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : ratingSummary ? (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="text-2xl font-bold tabular-nums text-foreground">
                    {ratingSummary.averageDriverRating.toFixed(1)}
                  </span>
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span className="text-xs text-muted-foreground">{ratingSummary.totalRatings} ratings</span>
                </div>
                <div className="space-y-1">
                  {(['5', '4', '3', '2', '1'] as const).map((star) => {
                    const count = ratingSummary.distribution[star] ?? 0
                    const max = Math.max(1, ...Object.values(ratingSummary.distribution))
                    return (
                      <div key={star} className="flex items-center gap-2 text-xs">
                        <span className="w-3 text-muted-foreground">{star}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
                          <div
                            className="h-full rounded-full bg-amber-400"
                            style={{ width: `${(count / max) * 100}%` }}
                          />
                        </div>
                        <span className="w-5 text-right tabular-nums text-muted-foreground">{count}</span>
                      </div>
                    )
                  })}
                </div>
              </>
            ) : null}
          </GlassCard>
        </div>
      )}
    </div>
  )
}
