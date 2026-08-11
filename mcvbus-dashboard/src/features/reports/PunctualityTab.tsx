/**
 * PunctualityTab — on-time rate GlassCard + Recharts BarChart by route.
 * Clicking a bar drills into GET /reports/routes/{id} for a per-stop
 * breakdown, shown inline below the chart.
 *
 * Note: RouteReportDto.byStop is permanently an empty array on the backend
 * ("Per-stop delay requires TripStopArrivals (Phase 7) — stubbed until
 * then" per ReportService.cs) — the drill-down panel shows an honest empty
 * state rather than a chart that can never have data.
 */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import { GlassCard } from '@/components/shared/GlassCard'
import { Skeleton } from '@/components/ui/skeleton'
import { ExportButton } from './ExportButton'
import { reportsApi } from '@/api/reports.api'
import { API } from '@/lib/constants'
import type { ReportDateRange } from '@/api/reports.api'

const ACCENT = '#f59e0b' // amber-500 — matches the app's accent colour throughout

export function PunctualityTab({ from, to }: ReportDateRange) {
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'punctuality', { from, to }],
    queryFn: () => reportsApi.getPunctuality({ from, to }),
  })

  const { data: routeReport, isLoading: isRouteLoading } = useQuery({
    queryKey: ['reports', 'routes', selectedRouteId, { from, to }],
    queryFn: () => reportsApi.getRouteReport(selectedRouteId!, { from, to }),
    enabled: selectedRouteId !== null,
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  if (!data) return null

  const chartData = data.byRoute.map((r) => ({
    routeId: r.routeId,
    name: r.routeName,
    onTimeRate: Math.round(r.onTimeRate * 100),
    avgDelayMinutes: Math.round(r.avgDelayMinutes * 10) / 10,
  }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <GlassCard className="p-4">
            <p className="text-xs text-muted-foreground">On-Time Rate</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{Math.round(data.onTimeRate * 100)}%</p>
          </GlassCard>
          <GlassCard className="p-4">
            <p className="text-xs text-muted-foreground">Total Trips</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{data.totalTrips}</p>
          </GlassCard>
          <GlassCard className="p-4">
            <p className="text-xs text-muted-foreground">On-Time Trips</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{data.onTimeTrips}</p>
          </GlassCard>
          <GlassCard className="p-4">
            <p className="text-xs text-muted-foreground">Avg Delay</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{data.averageDelayMinutes.toFixed(1)} min</p>
          </GlassCard>
        </div>
        <ExportButton endpoint={API.REPORTS_PUNCTUALITY} params={{ from, to }} filename="punctuality.csv" />
      </div>

      {chartData.length === 0 ? (
        <GlassCard className="p-8 text-center text-sm text-muted-foreground">
          No trip data in this range yet.
        </GlassCard>
      ) : (
        <GlassCard className="p-4">
          <p className="mb-2 text-sm font-medium text-foreground">On-Time Rate by Route</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="currentColor" className="text-muted-foreground" />
              <YAxis tick={{ fontSize: 11 }} stroke="currentColor" className="text-muted-foreground" unit="%" />
              <Tooltip
                contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8, fontSize: 12 }}
                formatter={(value: number) => [`${value}%`, 'On-Time Rate']}
              />
              <Bar
                dataKey="onTimeRate"
                radius={[4, 4, 0, 0]}
                cursor="pointer"
                onClick={(entry) => setSelectedRouteId((entry as unknown as { routeId: number }).routeId)}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.routeId}
                    fill={ACCENT}
                    fillOpacity={selectedRouteId === entry.routeId ? 1 : 0.7}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>
      )}

      {selectedRouteId !== null && (
        <GlassCard className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">
              {routeReport?.routeName ?? 'Route'} — per-stop delay
            </p>
            <button
              onClick={() => setSelectedRouteId(null)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Close
            </button>
          </div>
          {isRouteLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : routeReport && routeReport.byStop.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={routeReport.byStop} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="stopName" tick={{ fontSize: 11 }} width={120} />
                <Tooltip contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="avgDelayMinutes" fill={ACCENT} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No per-stop delay data yet — this needs the stop-arrival tracking backend hasn't shipped.
            </p>
          )}
        </GlassCard>
      )}
    </div>
  )
}
