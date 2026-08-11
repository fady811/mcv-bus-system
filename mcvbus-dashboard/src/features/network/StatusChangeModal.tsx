/** StatusChangeModal — quick bus status change (e.g. into/out of maintenance). */
import { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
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
import { Textarea } from '@/components/ui/textarea'
import { busesApi } from '@/api/buses.api'
import { BusStatus, BUS_STATUS_LABELS } from '@/types/enums'
import type { ApiError, BusDto } from '@/types/api.types'

interface FormValues {
  status: BusStatus
  note: string
}

interface StatusChangeModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bus: BusDto | null
}

export function StatusChangeModal({ open, onOpenChange, bus }: StatusChangeModalProps) {
  const queryClient = useQueryClient()

  const { control, register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: { status: BusStatus.Available, note: '' },
  })

  useEffect(() => {
    if (open && bus) reset({ status: bus.status, note: '' })
  }, [open, bus, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      busesApi.patchStatus(bus!.busId, { status: values.status, note: values.note || undefined }),
    onSuccess(_data, values) {
      toast.success(`Bus status updated to ${BUS_STATUS_LABELS[values.status]}`)
      queryClient.invalidateQueries({ queryKey: ['buses'] })
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      toast.error(axiosErr.response?.data?.title ?? 'Failed to update bus status.')
    },
  })

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change Status — {bus?.plateNumber}</DialogTitle>
          <DialogDescription>
            Update the operational status of this bus.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <select
                  id="status"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value as BusStatus)}
                  disabled={mutation.isPending}
                >
                  {Object.entries(BUS_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="note">Note (optional)</Label>
            <Textarea
              id="note"
              placeholder="e.g. Scheduled service — engine oil change"
              disabled={mutation.isPending}
              {...register('note')}
            />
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
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : 'Update Status'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
