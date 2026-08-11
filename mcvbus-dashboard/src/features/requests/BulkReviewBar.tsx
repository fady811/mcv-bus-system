/**
 * BulkReviewBar — appears when one or more rows are selected. "Approve N" /
 * "Reject N" share one note field. Rejecting requires the note (same
 * server-side rule as the single ReviewModal); approving doesn't.
 * A 207 Multi-Status response shows per-item pass/fail inline.
 */
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useUiStore } from '@/store/ui.store'
import { requestsApi } from '@/api/requests.api'
import type { ApiError, BulkReviewItem } from '@/types/api.types'

interface BulkReviewBarProps {
  selectedIds: Set<number | string>
  onClear: () => void
}

export function BulkReviewBar({ selectedIds, onClear }: BulkReviewBarProps) {
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const [results, setResults] = useState<BulkReviewItem[] | null>(null)

  const mutation = useMutation({
    mutationFn: (decision: 'Approve' | 'Reject') =>
      requestsApi.bulkReview({
        requestIds: Array.from(selectedIds, Number),
        decision,
        adminNote: note,
      }),
    onSuccess(data) {
      setResults(data.items)
      const successCount = data.items.filter((i) => i.success).length
      toast.success(`Reviewed ${successCount} of ${data.items.length} requests`)
      queryClient.invalidateQueries({ queryKey: ['requests'] })
      for (let i = 0; i < successCount; i++) useUiStore.getState().decrementPendingRequests()
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      toast.error(axiosErr.response?.data?.title ?? 'Bulk review failed.')
    },
  })

  if (selectedIds.size === 0 && !results) return null

  function handleDone() {
    setResults(null)
    setNote('')
    onClear()
  }

  return (
    <div className="sticky bottom-4 z-10 rounded-xl border border-border bg-card p-4 shadow-lg">
      {results ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Bulk review results</p>
          <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">
            {results.map((r) => (
              <li key={r.requestId} className="flex items-center gap-2">
                {r.success ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-green-400" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                )}
                <span className="text-muted-foreground">
                  Request #{r.requestId}{r.error ? ` — ${r.error}` : ''}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end pt-1">
            <Button size="sm" onClick={handleDone}>Done</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <span className="text-sm font-medium text-foreground">{selectedIds.size} selected</span>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note applied to all selected requests (required to reject)"
            className="h-10 min-h-0 flex-1"
            disabled={mutation.isPending}
          />
          <Button
            variant="outline"
            size="sm"
            disabled={mutation.isPending}
            onClick={() => {
              setNote('')
              onClear()
            }}
          >
            Clear
          </Button>
          <Button
            size="sm"
            // Rejecting requires a note server-side (same rule as the single
            // ReviewModal); approving doesn't.
            disabled={mutation.isPending || !note.trim()}
            onClick={() => mutation.mutate('Reject')}
            variant="destructive"
          >
            Reject {selectedIds.size}
          </Button>
          <Button
            size="sm"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate('Approve')}
          >
            Approve {selectedIds.size}
          </Button>
        </div>
      )}
    </div>
  )
}
