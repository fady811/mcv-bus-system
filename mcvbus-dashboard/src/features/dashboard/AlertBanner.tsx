/**
 * AlertBanner — horizontally scrollable row of alert cards.
 *
 * Alerts arrive from two sources:
 *   1. GET /dashboard/alerts on page mount (backfill for missed SignalR events)
 *   2. SignalR events pushed directly into uiStore.alerts in real time
 *
 * Each card is dismissible client-side only (no API call — alerts are ephemeral).
 */
import { X, AlertTriangle, Clock, Siren } from 'lucide-react'
import { useUiStore } from '@/store/ui.store'
import { cn } from '@/lib/utils'

// ── Alert card ────────────────────────────────────────────────────────────

type Variant = 'default' | 'destructive' | 'success'

const VARIANT_STYLES: Record<Variant, string> = {
  default:     'border-amber-500/30 bg-amber-500/10 text-amber-300',
  destructive: 'border-red-500/30   bg-red-500/10   text-red-300',
  success:     'border-green-500/30 bg-green-500/10 text-green-300',
}

const VARIANT_ICONS: Record<Variant, React.ElementType> = {
  default:     Clock,
  destructive: Siren,
  success:     AlertTriangle,
}

interface AlertCardProps {
  id: string
  title: string
  description?: string
  variant?: Variant
  onDismiss: (id: string) => void
}

function AlertCard({ id, title, description, variant = 'default', onDismiss }: AlertCardProps) {
  const Icon = VARIANT_ICONS[variant]

  return (
    <div
      className={cn(
        'flex min-w-[220px] max-w-xs flex-shrink-0 items-start gap-3 rounded-xl border px-4 py-3',
        VARIANT_STYLES[variant],
      )}
      role="alert"
    >
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0" />
      <div className="flex-1 overflow-hidden">
        <p className="truncate text-sm font-medium">{title}</p>
        {description && (
          <p className="mt-0.5 truncate text-xs opacity-75">{description}</p>
        )}
      </div>
      <button
        onClick={() => onDismiss(id)}
        className="ml-1 flex-shrink-0 rounded p-0.5 opacity-70 hover:opacity-100 focus:outline-none focus-visible:ring-1 focus-visible:ring-current"
        aria-label="Dismiss alert"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

// ── AlertBanner ───────────────────────────────────────────────────────────

export function AlertBanner() {
  const alerts    = useUiStore((s) => s.alerts)
  const removeAlert = useUiStore((s) => s.removeAlert)

  if (alerts.length === 0) return null

  return (
    <div
      className="flex gap-3 overflow-x-auto pb-1 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10"
      aria-label="Active alerts"
    >
      {alerts.map((alert) => (
        <AlertCard
          key={alert.id}
          id={alert.id}
          title={alert.title}
          description={alert.description}
          variant={alert.variant}
          onDismiss={removeAlert}
        />
      ))}
    </div>
  )
}
