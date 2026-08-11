/**
 * ReviewModal — approve or reject a pending request.
 *
 * Shows type-specific detail fields based on requestType, then a decision
 * radio + note field (required when rejecting, optional when approving —
 * the backend enforces the same rule server-side). Uses the request's own
 * cached rowVersion for If-Match; a 409 (already reviewed, or a stale
 * rowVersion) is shown inline rather than as a toast, since the admin needs
 * to see it without losing their note text.
 */
import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { StatusChip } from '@/components/shared/StatusChip'
import { useUiStore } from '@/store/ui.store'
import { requestsApi } from '@/api/requests.api'
import { routesApi } from '@/api/routes.api'
import { stopsApi } from '@/api/stops.api'
import { RequestType, REQUEST_TYPE_LABELS, ABSENCE_REASON_LABELS } from '@/types/enums'
import type { ApiError, RequestDto } from '@/types/api.types'

const schema = z
  .object({
    decision: z.enum(['Approve', 'Reject']),
    adminNote: z.string().optional(),
  })
  .refine((v) => v.decision !== 'Reject' || !!v.adminNote?.trim(), {
    message: 'A note is required when rejecting a request',
    path: ['adminNote'],
  })
type FormValues = z.infer<typeof schema>

interface ReviewModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  request: RequestDto | null
}

function RequestDetail({ request }: { request: RequestDto }) {
  const { data: routeOptions } = useQuery({
    queryKey: ['routes', 'all'],
    queryFn: () => routesApi.list({ pageSize: 200 }),
  })
  const { data: stopOptions } = useQuery({
    queryKey: ['stops', 'all'],
    queryFn: () => stopsApi.list({ pageSize: 200 }),
  })

  const routeName = routeOptions?.items.find((r) => r.routeId === request.requestedRouteId)?.routeName
  const stopName = stopOptions?.items.find((s) => s.stopId === request.requestedStopId)?.stopName

  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-background/50 p-3 text-sm">
      {request.requestType === RequestType.RouteChange && (
        <>
          <p>Requested route: <span className="text-foreground">{routeName ?? `#${request.requestedRouteId}`}</span></p>
          <p>Pickup stop: <span className="text-foreground">{stopName ?? `#${request.requestedStopId}`}</span></p>
        </>
      )}
      {request.requestType === RequestType.Absence && (
        <p>
          Reason: <span className="text-foreground">
            {request.absenceReason ? ABSENCE_REASON_LABELS[request.absenceReason] : '—'}
          </span>
        </p>
      )}
      {request.requestType === RequestType.LateArrival && (
        <p>Expected arrival: <span className="text-foreground">{request.expectedArrivalTime ?? '—'}</span></p>
      )}
      {request.requestType === RequestType.TemporaryStopChange && (
        <p>Target stop: <span className="text-foreground">{stopName ?? `#${request.requestedStopId}`}</span></p>
      )}
      {request.reason && <p>Note from employee: <span className="text-foreground">{request.reason}</span></p>}
    </div>
  )
}

export function ReviewModal({ open, onOpenChange, request }: ReviewModalProps) {
  const queryClient = useQueryClient()
  const [conflictError, setConflictError] = useState<string | null>(null)

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { decision: 'Approve', adminNote: '' },
  })
  const decision = watch('decision')

  useEffect(() => {
    if (open) {
      reset({ decision: 'Approve', adminNote: '' })
      setConflictError(null)
    }
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      if (!request) throw new Error('No request selected')
      return values.decision === 'Approve'
        ? requestsApi.approve(request.requestId, { adminNote: values.adminNote || undefined }, request.rowVersion)
        : requestsApi.reject(request.requestId, { adminNote: values.adminNote! }, request.rowVersion)
    },
    onSuccess(_data, values) {
      toast.success(values.decision === 'Approve' ? 'Request approved' : 'Request rejected')
      queryClient.invalidateQueries({ queryKey: ['requests'] })
      useUiStore.getState().decrementPendingRequests()
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        setConflictError(axiosErr.response.data?.title ?? 'This request has already been reviewed.')
        return
      }
      const apiErrors = axiosErr.response?.data?.errors
      if (axiosErr.response?.status === 422 && apiErrors) {
        Object.values(apiErrors).forEach((messages) => toast.error(messages[0]))
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to review request.')
    },
  })

  if (!request) return null

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {REQUEST_TYPE_LABELS[request.requestType]} — {request.employeeName}
          </DialogTitle>
          <DialogDescription>
            Target date {request.targetDate} · <StatusChip variant="request" status={request.status} />
          </DialogDescription>
        </DialogHeader>

        <RequestDetail request={request} />

        {conflictError && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {conflictError}
          </div>
        )}

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <Controller
            control={control}
            name="decision"
            render={({ field }) => (
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    checked={field.value === 'Approve'}
                    onChange={() => field.onChange('Approve')}
                    disabled={mutation.isPending}
                  />
                  Approve
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    checked={field.value === 'Reject'}
                    onChange={() => field.onChange('Reject')}
                    disabled={mutation.isPending}
                  />
                  Reject
                </label>
              </div>
            )}
          />

          <div className="space-y-1.5">
            <Label htmlFor="adminNote">
              Note {decision === 'Reject' ? '(required)' : '(optional)'}
            </Label>
            <Textarea
              id="adminNote"
              placeholder={decision === 'Reject' ? 'Explain why this request is rejected' : 'Optional note'}
              disabled={mutation.isPending}
              {...register('adminNote')}
            />
            {errors.adminNote && <p className="text-xs text-destructive">{errors.adminNote.message}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={decision === 'Reject' ? 'destructive' : 'default'}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Saving…' : decision === 'Reject' ? 'Reject Request' : 'Approve Request'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
