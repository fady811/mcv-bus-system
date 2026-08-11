/** BusFormModal — create/edit a bus. Status defaults to Available for new buses. */
import { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { busesApi } from '@/api/buses.api'
import { BusStatus, BUS_STATUS_LABELS } from '@/types/enums'
import type { ApiError, BusDto } from '@/types/api.types'

const schema = z.object({
  plateNumber: z.string().min(1, 'Plate number is required'),
  capacity: z.number({ invalid_type_error: 'Capacity is required' }).int().min(1, 'Must be at least 1'),
  isBackup: z.boolean(),
  status: z.enum(['Available', 'OnTrip', 'Maintenance', 'OutOfService']),
})
type FormValues = z.infer<typeof schema>

interface BusFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bus?: BusDto | null
}

export function BusFormModal({ open, onOpenChange, bus }: BusFormModalProps) {
  const queryClient = useQueryClient()
  const isEdit = !!bus

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { plateNumber: '', capacity: 30, isBackup: false, status: BusStatus.Available },
  })

  useEffect(() => {
    if (!open) return
    if (bus) {
      reset({
        plateNumber: bus.plateNumber,
        capacity: bus.capacity,
        isBackup: bus.isBackup,
        status: bus.status,
      })
    } else {
      reset({ plateNumber: '', capacity: 30, isBackup: false, status: BusStatus.Available })
    }
  }, [open, bus, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      isEdit ? busesApi.update(bus!.busId, values) : busesApi.create(values),
    onSuccess() {
      toast.success(isEdit ? 'Bus updated' : 'Bus registered')
      queryClient.invalidateQueries({ queryKey: ['buses'] })
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        setError('plateNumber', {
          message:
            axiosErr.response.data?.title ??
            'A bus with this plate number already exists.',
        })
        return
      }
      const apiErrors = axiosErr.response?.data?.errors
      if (axiosErr.response?.status === 422 && apiErrors) {
        const fieldMap: Record<string, keyof FormValues> = {
          platenumber: 'plateNumber',
          capacity: 'capacity',
          isbackup: 'isBackup',
          status: 'status',
        }
        Object.entries(apiErrors).forEach(([field, messages]) => {
          const key = fieldMap[field.toLowerCase()]
          if (key) setError(key, { message: messages[0] })
          else toast.error(messages[0])
        })
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to save bus.')
    },
  })

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Bus' : 'Add Bus'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update this bus’s details.' : 'Register a new bus to the fleet.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="plateNumber">Plate Number</Label>
            <Input
              id="plateNumber"
              placeholder="e.g. ABC-1234"
              disabled={mutation.isPending}
              {...register('plateNumber')}
            />
            {errors.plateNumber && (
              <p className="text-xs text-destructive">{errors.plateNumber.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="capacity">Capacity</Label>
            <Input
              id="capacity"
              type="number"
              min={1}
              disabled={mutation.isPending}
              {...register('capacity', { valueAsNumber: true })}
            />
            {errors.capacity && (
              <p className="text-xs text-destructive">{errors.capacity.message}</p>
            )}
          </div>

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

          <Controller
            control={control}
            name="isBackup"
            render={({ field }) => (
              <label className="flex w-fit items-center gap-2 text-sm">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(!!v)}
                  disabled={mutation.isPending}
                />
                Backup bus
              </label>
            )}
          />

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
              {mutation.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Register Bus'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
