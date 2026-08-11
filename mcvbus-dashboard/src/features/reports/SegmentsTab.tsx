/**
 * SegmentsTab — learned travel times by segment + hour slot.
 *
 * NOT WIRED TO A LIVE ENDPOINT: confirmed no `/eta/segments` route exists
 * anywhere in the backend controllers, matching Dashboard_Tasks.md's own
 * "⚠ backend Phase 7 — not yet available" flag. Placeholder only.
 */
import { GlassCard } from '@/components/shared/GlassCard'
import { Clock } from 'lucide-react'

export function SegmentsTab() {
  return (
    <GlassCard className="flex flex-col items-center gap-2 p-10 text-center">
      <Clock className="h-6 w-6 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">No segment data yet</p>
      <p className="max-w-sm text-xs text-muted-foreground">
        Learned travel times by segment and hour slot will appear here once the ETA/segments
        backend ships.
      </p>
    </GlassCard>
  )
}
