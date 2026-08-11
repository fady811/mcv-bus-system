/**
 * TripScheduleModal — schedule a single new trip (POST /trips).
 *
 * 409 RESOURCE_DOUBLE_BOOKED is shown inline against whichever field
 * (bus or driver) the response identifies as conflicting, rather than as a
 * generic toast — the admin needs to know which resource to swap out.
 */
import { useEffect, useState } from 'react'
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
import { TripFormFields, type TripFormValues } from './TripFormFields'
import { tripsApi } from '@/api/trips.api'
import type { ApiError } from '@/types/api.types'

const idField = (label: string) =>
  z
    .union([z.number(), z.literal('')])
    .refine((v) => v !== '' && v > 0, { message: `${label} is required` })

const schema = z.object({
  routeId: idField('Route'),
  busId: idField('Bus'),
  driverId: idField('Driver'),
  scheduledStartLocal: z
    .string()
    .min(1, 'Date & time is required')
    .refine((v) => new Date(v).getTime() > Date.now(), 'Scheduled start cannot be in the past'),
})

interface TripScheduleModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TripScheduleModal({ open, onOpenChange }: TripScheduleModalProps) {
  const queryClient = useQueryClient()
  const [busConflict, setBusConflict] = useState<string>()
  const [driverConflict, setDriverConflict] = useState<string>()

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TripFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { routeId: '', busId: '', driverId: '', scheduledStartLocal: '' },
  })

  useEffect(() => {
    if (open) {
      reset({ routeId: '', busId: '', driverId: '', scheduledStartLocal: '' })
      setBusConflict(undefined)
      setDriverConflict(undefined)
    }
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: TripFormValues) =>
      tripsApi.create({
        routeId: Number(values.routeId),
        busId: Number(values.busId),
        driverId: Number(values.driverId),
        tripDate: values.scheduledStartLocal.slice(0, 10),
        scheduledStart: new Date(values.scheduledStartLocal).toISOString(),
      }),
    onSuccess() {
      toast.success('Trip scheduled')
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      onOpenChange(false)
    },
    onError(err) {
      setBusConflict(undefined)
      setDriverConflict(undefined)
      const axiosErr = err as AxiosError<ApiError>
      const status = axiosErr.response?.status
      const title = axiosErr.response?.data?.title ?? ''

      if (status === 409) {
        // Identify which resource conflicts from the message text — the API
        // doesn't return a structured field, just a human-readable title.
        if (/bus/i.test(title)) setBusConflict(title)
        else if (/driver/i.test(title)) setDriverConflict(title)
        else toast.error(title || 'This bus or driver is already booked at this time.')
        return
      }

      const apiErrors = axiosErr.response?.data?.errors
      if (status === 422 && apiErrors) {
        Object.values(apiErrors).forEach((messages) => toast.error(messages[0]))
        return
      }

      toast.error(title || 'Failed to schedule trip.')
    },
  })

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Schedule Trip</DialogTitle>
          <DialogDescription>Assign a route, bus, and driver for a new trip.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <TripFormFields
            control={control}
            errors={errors}
            disabled={mutation.isPending}
            busConflict={busConflict}
            driverConflict={driverConflict}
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
              {mutation.isPending ? 'Scheduling…' : 'Schedule Trip'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
