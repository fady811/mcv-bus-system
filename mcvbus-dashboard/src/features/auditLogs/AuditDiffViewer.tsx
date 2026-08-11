/**
 * AuditDiffViewer — side drawer showing a two-column diff of an audit log
 * entry's oldValues/newValues JSON strings. Keys only in oldValues are
 * "removed" (red), keys only in newValues are "added" (green), keys with a
 * changed value are shown old→new, and unchanged keys are grey. Truncated
 * at 10 rows with a "Show more" toggle for wide entities.
 */
import { useMemo, useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import type { AuditLogItem } from '@/types/api.types'

interface AuditDiffViewerProps {
  entry: AuditLogItem | null
  onOpenChange: (open: boolean) => void
}

type DiffRow = {
  key: string
  kind: 'added' | 'removed' | 'changed' | 'unchanged'
  oldValue?: unknown
  newValue?: unknown
}

function safeParse(json: string | null): Record<string, unknown> | null {
  if (!json) return null
  try {
    const parsed: unknown = JSON.parse(json)
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function formatValue(v: unknown): string {
  if (v === undefined) return '—'
  if (v === null) return 'null'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

function buildDiff(oldValues: string | null, newValues: string | null): DiffRow[] {
  const oldObj = safeParse(oldValues) ?? {}
  const newObj = safeParse(newValues) ?? {}
  const keys = Array.from(new Set([...Object.keys(oldObj), ...Object.keys(newObj)])).sort()

  return keys.map((key) => {
    const inOld = Object.prototype.hasOwnProperty.call(oldObj, key)
    const inNew = Object.prototype.hasOwnProperty.call(newObj, key)
    if (inOld && !inNew) return { key, kind: 'removed', oldValue: oldObj[key] }
    if (!inOld && inNew) return { key, kind: 'added', newValue: newObj[key] }
    if (JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key])) {
      return { key, kind: 'changed', oldValue: oldObj[key], newValue: newObj[key] }
    }
    return { key, kind: 'unchanged', oldValue: oldObj[key], newValue: newObj[key] }
  })
}

const KIND_STYLES: Record<DiffRow['kind'], string> = {
  added: 'bg-green-500/10 text-green-400',
  removed: 'bg-red-500/10 text-red-400',
  changed: 'bg-amber-500/10 text-amber-400',
  unchanged: 'text-muted-foreground',
}

const TRUNCATE_AT = 10

export function AuditDiffViewer({ entry, onOpenChange }: AuditDiffViewerProps) {
  const [showAll, setShowAll] = useState(false)

  const rows = useMemo(
    () => (entry ? buildDiff(entry.oldValues, entry.newValues) : []),
    [entry],
  )
  const visibleRows = showAll ? rows : rows.slice(0, TRUNCATE_AT)

  return (
    <Sheet open={!!entry} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto border-border bg-card sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>
            {entry?.action} {entry?.entity} #{entry?.entityId}
          </SheetTitle>
          <SheetDescription>
            {entry && new Date(entry.createdAt).toLocaleString()} · {entry?.userName ?? 'System'}
            {entry?.ipAddress && ` · ${entry.ipAddress}`}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
              No field-level values recorded for this entry.
            </p>
          ) : (
            <div className="overflow-hidden rounded-lg border border-border">
              <div className="grid grid-cols-[1fr_1fr_1fr] gap-px bg-border text-xs font-medium text-muted-foreground">
                <div className="bg-card px-3 py-2">Field</div>
                <div className="bg-card px-3 py-2">Before</div>
                <div className="bg-card px-3 py-2">After</div>
              </div>
              {visibleRows.map((row) => (
                <div
                  key={row.key}
                  className={cn('grid grid-cols-[1fr_1fr_1fr] gap-px border-t border-border text-xs')}
                >
                  <div className="bg-card px-3 py-2 font-medium text-foreground">{row.key}</div>
                  <div className={cn('bg-card px-3 py-2 font-mono', KIND_STYLES[row.kind])}>
                    {row.kind === 'added' ? '—' : formatValue(row.oldValue)}
                  </div>
                  <div className={cn('bg-card px-3 py-2 font-mono', KIND_STYLES[row.kind])}>
                    {row.kind === 'removed' ? '—' : formatValue(row.newValue)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {rows.length > TRUNCATE_AT && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="text-xs font-medium text-primary hover:underline"
            >
              {showAll ? 'Show less' : `Show ${rows.length - TRUNCATE_AT} more`}
            </button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
