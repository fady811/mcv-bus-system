/** AttendanceTab — Recharts LineChart grouped by day/week, route filter, attendanceRate KPI. */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { GlassCard } from '@/components/shared/GlassCard'
import { Skeleton } from '@/components/ui/skeleton'
import { ExportButton } from './ExportButton'
import { reportsApi } from '@/api/reports.api'
import { routesApi } from '@/api/routes.api'
import { API } from '@/lib/constants'
import type { ReportDateRange } from '@/api/reports.api'

const PRESENT = '#22c55e' // green-500
const ABSENT = '#ef4444' // red-500
const NOTIFIED = '#3b82f6' // blue-500

export function AttendanceTab({ from, to }: ReportDateRange) {
  const [routeId, setRouteId] = useState<number | ''>('')
  const [groupBy, setGroupBy] = useState<'day' | 'week' | 'route'>('day')

  const { data: routeOptions } = useQuery({
    queryKey: ['routes', 'all'],
    queryFn: () => routesApi.list({ pageSize: 200 }),
  })

  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'attendance', { routeId, groupBy, from, to }],
    queryFn: () => reportsApi.getAttendance({ routeId: routeId || undefined, groupBy, from, to }),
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            value={routeId}
            onChange={(e) => setRouteId(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">All routes</option>
            {routeOptions?.items.map((r) => (
              <option key={r.routeId} value={r.routeId}>
                {r.routeName}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as typeof groupBy)}
          >
            <option value="day">By day</option>
            <option value="week">By week</option>
            <option value="route">By route</option>
          </select>
        </div>
        <ExportButton
          endpoint={API.REPORTS_ATTENDANCE}
          params={{ routeId: routeId || undefined, groupBy, from, to }}
          filename="attendance.csv"
        />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <GlassCard className="p-4">
          <p className="text-xs text-muted-foreground">Attendance Rate</p>
          <p className="mt-1 text-2xl font-bold text-foreground">{Math.round(data.attendanceRate * 100)}%</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-muted-foreground">Present</p>
          <p className="mt-1 text-2xl font-bold text-green-400">{data.presentCount}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-muted-foreground">Absent</p>
          <p className="mt-1 text-2xl font-bold text-red-400">{data.absentCount}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-muted-foreground">Notified Absence</p>
          <p className="mt-1 text-2xl font-bold text-blue-400">{data.notifiedAbsenceCount}</p>
        </GlassCard>
      </div>

      {data.groups.length === 0 ? (
        <GlassCard className="p-8 text-center text-sm text-muted-foreground">
          No attendance records in this range yet.
        </GlassCard>
      ) : (
        <GlassCard className="p-4">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data.groups} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border" vertical={false} />
              <XAxis dataKey="groupKey" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="present" name="Present" stroke={PRESENT} strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="absent" name="Absent" stroke={ABSENT} strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="notifiedAbsence" name="Notified Absence" stroke={NOTIFIED} strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </GlassCard>
      )}
    </div>
  )
}
