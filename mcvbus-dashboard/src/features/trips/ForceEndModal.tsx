/** ForceEndModal — force-end a stale/in-progress trip (POST /trips/{id}/force-end). */
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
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
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { tripsApi } from '@/api/trips.api'
import { useUiStore } from '@/store/ui.store'
import type { ApiError } from '@/types/api.types'

const schema = z.object({
  reason: z.string().min(1, 'A reason is required'),
  actualEndLocal: z.string().min(1, 'Actual end time is required'),
})
type FormValues = z.infer<typeof schema>

interface ForceEndModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripId: number | null
  tripLabel?: string
}

function nowLocalInputValue(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ForceEndModal({ open, onOpenChange, tripId, tripLabel }: ForceEndModalProps) {
  const queryClient = useQueryClient()
  const decrementActiveTrips = useUiStore((s) => s.decrementActiveTrips)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { reason: '', actualEndLocal: nowLocalInputValue() },
  })

  useEffect(() => {
    if (open) reset({ reason: '', actualEndLocal: nowLocalInputValue() })
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      if (!tripId) throw new Error('No trip selected')
      return tripsApi.forceEnd(tripId, {
        reason: values.reason,
        actualEnd: new Date(values.actualEndLocal).toISOString(),
      })
    },
    onSuccess() {
      toast.success('Trip force-ended')
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      queryClient.invalidateQueries({ queryKey: ['trips', 'stale'] })
      decrementActiveTrips()
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      toast.error(axiosErr.response?.data?.title ?? 'Failed to force-end trip.')
    },
  })

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Force End Trip{tripLabel ? ` — ${tripLabel}` : ''}</DialogTitle>
          <DialogDescription>
            Marks the trip as completed even though it never received a normal end signal.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason</Label>
            <Textarea
              id="reason"
              placeholder="e.g. Driver's device lost signal near end of route"
              disabled={mutation.isPending}
              {...register('reason')}
            />
            {errors.reason && <p className="text-xs text-destructive">{errors.reason.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="actualEndLocal">Actual End Time</Label>
            <Input
              id="actualEndLocal"
              type="datetime-local"
              disabled={mutation.isPending}
              {...register('actualEndLocal')}
            />
            {errors.actualEndLocal && (
              <p className="text-xs text-destructive">{errors.actualEndLocal.message}</p>
            )}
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
            <Button type="submit" variant="destructive" disabled={mutation.isPending}>
              {mutation.isPending ? 'Ending…' : 'Force End Trip'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
