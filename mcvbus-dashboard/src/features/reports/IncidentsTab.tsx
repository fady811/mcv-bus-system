/** IncidentsTab — PieChart by type, BarChart by severity, mean-time-to-resolution stat. */
import { useQuery } from '@tanstack/react-query'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { GlassCard } from '@/components/shared/GlassCard'
import { Skeleton } from '@/components/ui/skeleton'
import { ExportButton } from './ExportButton'
import { reportsApi } from '@/api/reports.api'
import { API } from '@/lib/constants'
import { INCIDENT_TYPE_LABELS, IncidentType } from '@/types/enums'
import type { ReportDateRange } from '@/api/reports.api'

// Fixed categorical order, matching the app's established status-colour
// language (StatusChip) rather than an arbitrary generated palette.
const TYPE_COLOURS = ['#ef4444', '#f59e0b', '#3b82f6', '#a1a1aa'] // red, amber, blue, zinc
const SEVERITY_COLOURS: Record<number, string> = {
  1: '#22c55e', // green
  2: '#eab308', // yellow
  3: '#f97316', // orange
  4: '#ef4444', // red
  5: '#7f1d1d', // dark red
}
const SEVERITY_LABELS: Record<number, string> = { 1: 'Low', 2: 'Medium', 3: 'High', 4: 'Critical', 5: 'Critical' }

export function IncidentsTab({ from, to }: ReportDateRange) {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'incidents', { from, to }],
    queryFn: () => reportsApi.getIncidents({ from, to }),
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

  const typeData = data.byType.map((t) => ({
    name: INCIDENT_TYPE_LABELS[t.type as IncidentType] ?? t.type,
    value: t.count,
  }))
  const severityData = data.bySeverity
    .slice()
    .sort((a, b) => a.severity - b.severity)
    .map((s) => ({ name: SEVERITY_LABELS[s.severity] ?? `Severity ${s.severity}`, severity: s.severity, count: s.count }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-4">
          <GlassCard className="p-4">
            <p className="text-xs text-muted-foreground">Total Incidents</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{data.totalIncidents}</p>
          </GlassCard>
          <GlassCard className="p-4">
            <p className="text-xs text-muted-foreground">Open</p>
            <p className="mt-1 text-2xl font-bold text-red-400">{data.openIncidents}</p>
          </GlassCard>
          <GlassCard className="p-4">
            <p className="text-xs text-muted-foreground">Mean Time to Resolution</p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              {Math.round(data.meanTimeToResolutionMinutes)} min
            </p>
          </GlassCard>
        </div>
        <ExportButton endpoint={API.REPORTS_INCIDENTS} params={{ from, to }} filename="incidents.csv" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard className="p-4">
          <p className="mb-2 text-sm font-medium text-foreground">By Type</p>
          {typeData.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">No incidents in this range.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={typeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {typeData.map((_, i) => (
                    <Cell key={i} fill={TYPE_COLOURS[i % TYPE_COLOURS.length]} />
                  ))}
                </Pie>
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </GlassCard>

        <GlassCard className="p-4">
          <p className="mb-2 text-sm font-medium text-foreground">By Severity</p>
          {severityData.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">No incidents in this range.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={severityData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {severityData.map((entry) => (
                    <Cell key={entry.severity} fill={SEVERITY_COLOURS[entry.severity] ?? '#a1a1aa'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </GlassCard>
      </div>
    </div>
  )
}
