/**
 * SummaryGrid — 9 KPI tiles pulled from GET /dashboard/summary.
 *
 * Layout: responsive grid (2 cols mobile → 3 cols md → auto-fit on xl).
 * Each tile is a GlassCard with a glow colour that reflects health:
 *   active trips   → blue
 *   delayed        → red if > 0, green if 0
 *   open incidents → red if > 0, none if 0
 *   pending req    → amber if > 0, none if 0
 *   buses avail    → green
 *   buses on trip  → blue
 *   maintenance    → grey
 *   on-time rate   → green ≥ 90%, amber ≥ 70%, red < 70%
 *   avg rating     → amber (star icon)
 */
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  Clock,
  AlertTriangle,
  ClipboardList,
  Bus,
  Wrench,
  CheckCircle,
  Star,
} from 'lucide-react'
import { GlassCard } from '@/components/shared/GlassCard'
import { Skeleton } from '@/components/ui/skeleton'
import { dashboardApi } from '@/api/dashboard.api'
import type { DashboardSummary } from '@/types/api.types'
import { cn } from '@/lib/utils'

// ── Tile config ───────────────────────────────────────────────────────────

type GlowVariant = 'none' | 'green' | 'amber' | 'red' | 'blue'
type Format = 'count' | 'percent' | 'rating'

interface TileConfig {
  key: keyof DashboardSummary
  label: string
  Icon: React.ElementType
  format: Format
  /** Static glow — or null to compute dynamically from value */
  glow: GlowVariant | null
}

const TILES: TileConfig[] = [
  { key: 'activeTrips',              label: 'Active Trips',     Icon: Activity,       format: 'count',   glow: 'blue'  },
  { key: 'delayedTrips',             label: 'Delayed',          Icon: Clock,          format: 'count',   glow: null    },
  { key: 'openIncidents',            label: 'Open Incidents',   Icon: AlertTriangle,  format: 'count',   glow: null    },
  { key: 'pendingRequests',          label: 'Pending Requests', Icon: ClipboardList,  format: 'count',   glow: null    },
  { key: 'busesAvailable',           label: 'Buses Available',  Icon: Bus,            format: 'count',   glow: 'green' },
  { key: 'busesOnTrip',              label: 'Buses On Trip',    Icon: Bus,            format: 'count',   glow: 'blue'  },
  { key: 'busesUnderMaintenance',    label: 'Maintenance',      Icon: Wrench,         format: 'count',   glow: 'none'  },
  { key: 'todayOnTimeRate',          label: 'On-Time Rate',     Icon: CheckCircle,    format: 'percent', glow: null    },
  { key: 'averageRatingLast7Days',   label: 'Avg Rating (7d)',  Icon: Star,           format: 'rating',  glow: 'amber' },
]

function computeGlow(tile: TileConfig, value: number): GlowVariant {
  if (tile.glow !== null) return tile.glow

  switch (tile.key) {
    case 'delayedTrips':    return value > 0 ? 'red'  : 'green'
    case 'openIncidents':   return value > 0 ? 'red'  : 'none'
    case 'pendingRequests': return value > 0 ? 'amber' : 'none'
    case 'todayOnTimeRate':
      if (value >= 0.9) return 'green'
      if (value >= 0.7) return 'amber'
      return 'red'
    default: return 'none'
  }
}

function formatValue(format: Format, value: number): string {
  if (format === 'percent') return `${Math.round(value * 100)}%`
  if (format === 'rating')  return value.toFixed(1)
  return String(value)
}

// ── Loading skeleton ──────────────────────────────────────────────────────

function SummaryGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
      {TILES.map((t) => (
        <div key={t.key} className="rounded-2xl bg-white/5 border border-white/10 p-5">
          <Skeleton className="mb-3 h-4 w-28 bg-white/10" />
          <Skeleton className="h-8 w-16 bg-white/10" />
        </div>
      ))}
    </div>
  )
}

// ── Tile ─────────────────────────────────────────────────────────────────

interface KpiTileProps {
  tile: TileConfig
  value: number
}

function KpiTile({ tile, value }: KpiTileProps) {
  const { label, Icon, format } = tile
  const glow = computeGlow(tile, value)
  const display = formatValue(format, value)

  const iconColour: Record<GlowVariant, string> = {
    none:  'text-muted-foreground',
    green: 'text-green-400',
    amber: 'text-amber-400',
    red:   'text-red-400',
    blue:  'text-blue-400',
  }

  const valueColour: Record<GlowVariant, string> = {
    none:  'text-foreground',
    green: 'text-green-300',
    amber: 'text-amber-300',
    red:   'text-red-300',
    blue:  'text-blue-300',
  }

  return (
    <GlassCard glow={glow} className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <Icon className={cn('h-4 w-4', iconColour[glow])} />
      </div>
      <div className="flex items-end gap-1.5">
        <span className={cn('text-3xl font-bold tabular-nums leading-none', valueColour[glow])}>
          {display}
        </span>
        {format === 'rating' && (
          <Star className="mb-0.5 h-4 w-4 fill-amber-400 text-amber-400" />
        )}
      </div>
    </GlassCard>
  )
}

// ── SummaryGrid ───────────────────────────────────────────────────────────

export function SummaryGrid() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn:  dashboardApi.getSummary,
    // Dashboard KPIs are live-ish — refetch every 60 s as a safety net.
    // SignalR invalidates on relevant events so this is just a heartbeat.
    refetchInterval: 60_000,
    staleTime: 30_000,
  })

  if (isLoading) return <SummaryGridSkeleton />

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-white/5 border border-white/10 p-6 text-sm text-muted-foreground">
        Failed to load summary metrics.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-4">
      {TILES.map((tile) => (
        <KpiTile key={tile.key} tile={tile} value={data[tile.key] as number} />
      ))}
    </div>
  )
}
