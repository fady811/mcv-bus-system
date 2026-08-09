/**
 * RecentIncidentsPanel — last 5 unresolved incidents.
 *
 * Data: GET /incidents?isResolved=false&pageSize=5
 * Updated by SignalR `IncidentReported` which invalidates `['incidents']`.
 * Links to /incidents for the full list.
 */
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ChevronRight, ExternalLink } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusChip } from '@/components/shared/StatusChip'
import { incidentsApi } from '@/api/incidents.api'
import type { IncidentSummary } from '@/types/api.types'
import { cn } from '@/lib/utils'

// ── Severity helpers ──────────────────────────────────────────────────────

const SEVERITY_LABEL: Record<number, string> = {
  1: 'Minor',
  2: 'Low',
  3: 'Moderate',
  4: 'High',
  5: 'Critical',
}

const SEVERITY_COLOUR: Record<number, string> = {
  1: 'text-green-400',
  2: 'text-blue-400',
  3: 'text-amber-400',
  4: 'text-orange-400',
  5: 'text-red-400',
}

const SEVERITY_DOT: Record<number, string> = {
  1: 'bg-green-400',
  2: 'bg-blue-400',
  3: 'bg-amber-400',
  4: 'bg-orange-400',
  5: 'bg-red-500',
}

// ── Incident row ──────────────────────────────────────────────────────────

interface IncidentRowProps {
  incident: IncidentSummary
  onClick: () => void
}

function IncidentRow({ incident, onClick }: IncidentRowProps) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {/* Severity dot */}
      <div className="mt-1.5 flex-shrink-0">
        <span
          className={cn('block h-2 w-2 rounded-full', SEVERITY_DOT[incident.severity])}
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">
            {incident.routeName}
          </span>
          <span className={cn('text-xs font-medium', SEVERITY_COLOUR[incident.severity])}>
            {SEVERITY_LABEL[incident.severity]}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <StatusChip variant="incidentType" status={incident.incidentType} />
          <span>·</span>
          <span>{formatDistanceToNow(new Date(incident.reportedAt), { addSuffix: true })}</span>
        </div>
      </div>

      <ChevronRight className="mt-1 h-4 w-4 flex-shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </button>
  )
}

// ── Loading skeleton ──────────────────────────────────────────────────────

function PanelSkeleton() {
  return (
    <div className="space-y-1 p-1">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-start gap-3 px-3 py-2.5">
          <Skeleton className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-white/10" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-36 bg-white/10" />
            <Skeleton className="h-3 w-24 bg-white/10" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ── RecentIncidentsPanel ──────────────────────────────────────────────────

export function RecentIncidentsPanel() {
  const navigate = useNavigate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['incidents', { isResolved: false, pageSize: 5 }],
    queryFn:  () => incidentsApi.list({ isResolved: false, pageSize: 5 }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  })

  const incidents: IncidentSummary[] = data?.items ?? []

  return (
    <div className="flex h-full flex-col rounded-2xl bg-white/5 border border-white/10">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-red-400" />
          <h3 className="text-sm font-semibold text-foreground">Open Incidents</h3>
          {!isLoading && incidents.length > 0 && (
            <span className="rounded-full bg-red-500/20 px-1.5 py-0.5 text-[11px] font-medium text-red-400">
              {incidents.length}
            </span>
          )}
        </div>
        <button
          onClick={() => navigate('/incidents')}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          aria-label="View all incidents"
        >
          View all
          <ExternalLink className="h-3 w-3" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto py-1">
        {isLoading && <PanelSkeleton />}

        {!isLoading && error && (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            Failed to load incidents.
          </p>
        )}

        {!isLoading && !error && incidents.length === 0 && (
          <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
            <AlertTriangle className="mb-2 h-8 w-8 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">No open incidents</p>
          </div>
        )}

        {!isLoading && incidents.map((incident) => (
          <IncidentRow
            key={incident.incidentId}
            incident={incident}
            onClick={() => navigate(`/incidents`)}
          />
        ))}
      </div>
    </div>
  )
}
