/**
 * EditConflictDialog — field-level diff shown on a 409 concurrency conflict
 * (row version mismatch) when editing a trip. The admin can retry with the
 * server's current row version, or cancel and re-open the edit modal fresh.
 */
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { ConcurrencyConflictField } from '@/types/api.types'

/**
 * Slimmed down to just what the dialog needs — built from the top-level
 * fields on ApiError when code === 'CONCURRENCY_CONFLICT' (see EditTripModal).
 * lastModifiedBy/lastModifiedAt come back null from the live backend when
 * the previous edit wasn't attributed to a user (e.g. a system process).
 */
export interface TripConcurrencyConflict {
  lastModifiedBy: string | null
  lastModifiedAt: string | null
  currentRowVersion: string
  fields: ConcurrencyConflictField[]
}

interface EditConflictDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conflict: TripConcurrencyConflict | null
  onRetry: () => void
  isRetrying?: boolean
}

export function EditConflictDialog({
  open,
  onOpenChange,
  conflict,
  onRetry,
  isRetrying,
}: EditConflictDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>This trip changed since you loaded it</DialogTitle>
          <DialogDescription>
            {conflict && (
              conflict.lastModifiedBy ? (
                <>
                  Last modified by <span className="font-medium text-foreground">{conflict.lastModifiedBy}</span>
                  {conflict.lastModifiedAt && <> at {new Date(conflict.lastModifiedAt).toLocaleString()}</>}.
                </>
              ) : (
                'It was modified by another request in the meantime.'
              )
            )}
          </DialogDescription>
        </DialogHeader>

        {conflict && conflict.fields.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Field</th>
                  <th className="px-3 py-2 font-medium">Your value</th>
                  <th className="px-3 py-2 font-medium">Current value</th>
                </tr>
              </thead>
              <tbody>
                {conflict.fields.map((f) => (
                  <tr key={f.field} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 font-medium text-foreground">{f.field}</td>
                    <td className="px-3 py-2 text-destructive">{String(f.submittedValue)}</td>
                    <td className="px-3 py-2 text-green-400">{String(f.currentValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={isRetrying} onClick={onRetry}>
            {isRetrying ? 'Retrying…' : 'Use current values and retry'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
