/**
 * EditTripModal — edit a scheduled trip (PUT /trips/{id}).
 *
 * Same fields as TripScheduleModal. Two distinct 409 shapes from the backend:
 *   - row version mismatch (concurrent edit, code CONCURRENCY_CONFLICT) →
 *     the field-level diff comes back as top-level properties on the error
 *     body (lastModifiedBy, lastModifiedAt, currentRowVersion, fields) —
 *     not nested under a `conflict` key; shown via EditConflictDialog.
 *   - scheduling conflict (double-booked bus/driver, code
 *     RESOURCE_DOUBLE_BOOKED) → same inline handling as TripScheduleModal.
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
import { EditConflictDialog, type TripConcurrencyConflict } from './EditConflictDialog'
import { tripsApi } from '@/api/trips.api'
import type { ApiError, TripDetail } from '@/types/api.types'

const idField = (label: string) =>
  z
    .union([z.number(), z.literal('')])
    .refine((v) => v !== '' && v > 0, { message: `${label} is required` })

const schema = z.object({
  routeId: idField('Route'),
  busId: idField('Bus'),
  driverId: idField('Driver'),
  scheduledStartLocal: z.string().min(1, 'Date & time is required'),
})

interface EditTripModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  trip: TripDetail | null
}

/** "2026-08-11T09:30:00Z" → "2026-08-11T09:30" for a datetime-local input */
function toLocalInputValue(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EditTripModal({ open, onOpenChange, trip }: EditTripModalProps) {
  const queryClient = useQueryClient()
  const [busConflict, setBusConflict] = useState<string>()
  const [driverConflict, setDriverConflict] = useState<string>()
  const [conflict, setConflict] = useState<TripConcurrencyConflict | null>(null)
  const [rowVersion, setRowVersion] = useState<string>('')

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
    if (open && trip) {
      reset({
        routeId: trip.routeId,
        busId: trip.busId,
        driverId: trip.driverId,
        scheduledStartLocal: toLocalInputValue(trip.scheduledStart),
      })
      setRowVersion(trip.rowVersion)
      setBusConflict(undefined)
      setDriverConflict(undefined)
      setConflict(null)
    }
  }, [open, trip, reset])

  function buildBody(values: TripFormValues) {
    return {
      routeId: Number(values.routeId),
      busId: Number(values.busId),
      driverId: Number(values.driverId),
      tripDate: values.scheduledStartLocal.slice(0, 10),
      scheduledStart: new Date(values.scheduledStartLocal).toISOString(),
    }
  }

  const mutation = useMutation({
    mutationFn: (values: TripFormValues) => {
      if (!trip) throw new Error('No trip to update')
      return tripsApi.update(trip.tripId, buildBody(values), rowVersion)
    },
    onSuccess() {
      toast.success('Trip updated')
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      onOpenChange(false)
    },
    onError(err) {
      setBusConflict(undefined)
      setDriverConflict(undefined)
      const axiosErr = err as AxiosError<ApiError>
      const status = axiosErr.response?.status
      const body = axiosErr.response?.data

      // CONCURRENCY_CONFLICT: the diff fields are top-level on the error
      // body, not nested under a `conflict` key — verified live.
      if (status === 409 && body?.code === 'CONCURRENCY_CONFLICT' && body.currentRowVersion && body.fields) {
        setConflict({
          lastModifiedBy: body.lastModifiedBy ?? null,
          lastModifiedAt: body.lastModifiedAt ?? null,
          currentRowVersion: body.currentRowVersion,
          fields: body.fields,
        })
        return
      }
      if (status === 409) {
        const title = body?.title ?? ''
        if (/bus/i.test(title)) setBusConflict(title)
        else if (/driver/i.test(title)) setDriverConflict(title)
        else toast.error(title || 'This bus or driver is already booked at this time.')
        return
      }
      if (status === 422 && body?.errors) {
        Object.values(body.errors).forEach((messages) => toast.error(messages[0]))
        return
      }
      toast.error(body?.title ?? 'Failed to update trip.')
    },
  })

  function handleRetry() {
    if (!conflict) return
    setRowVersion(conflict.currentRowVersion)
    setConflict(null)
    handleSubmit((v) => mutation.mutate(v))()
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Trip</DialogTitle>
            <DialogDescription>Update the route, bus, driver, or schedule.</DialogDescription>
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
                {mutation.isPending ? 'Saving…' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <EditConflictDialog
        open={!!conflict}
        onOpenChange={(v) => !v && setConflict(null)}
        conflict={conflict}
        onRetry={handleRetry}
        isRetrying={mutation.isPending}
      />
    </>
  )
}
