/**
 * ReplaceBusModal — dispatch a backup bus for a trip that's InProgress or
 * Stale (POST /trips/{id}/replace). The original trip is cancelled and a
 * new replacement trip is created; on success we navigate straight to it.
 */
import { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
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
import { tripsApi } from '@/api/trips.api'
import { busesApi } from '@/api/buses.api'
import { usersApi } from '@/api/users.api'
import { incidentsApi } from '@/api/incidents.api'
import { INCIDENT_TYPE_LABELS } from '@/types/enums'
import type { ApiError } from '@/types/api.types'

const idField = (label: string) =>
  z.union([z.number(), z.literal('')]).refine((v) => v !== '' && v > 0, { message: `${label} is required` })

const schema = z.object({
  busId: idField('Bus'),
  driverId: idField('Driver'),
  reason: z.string().min(1, 'A reason is required'),
  incidentId: z.union([z.number(), z.literal('')]),
})
type FormValues = z.infer<typeof schema>

const SELECT_CLASS =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50'

interface ReplaceBusModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripId: number
  /** Pre-fill when opened from an incident's "Dispatch Backup Bus" action */
  presetIncidentId?: number
}

export function ReplaceBusModal({ open, onOpenChange, tripId, presetIncidentId }: ReplaceBusModalProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const { data: busOptions } = useQuery({
    queryKey: ['buses', 'available', 'now'],
    queryFn: () => busesApi.available(new Date().toISOString()),
    enabled: open,
  })
  const { data: driverOptions } = useQuery({
    queryKey: ['users', { role: 'Driver', isActive: true }],
    queryFn: () => usersApi.list({ role: 'Driver', isActive: true, pageSize: 200 }),
    enabled: open,
  })
  const { data: incidentOptions } = useQuery({
    queryKey: ['incidents', { isResolved: false }],
    queryFn: () => incidentsApi.list({ isResolved: false, pageSize: 100 }),
    enabled: open,
  })

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { busId: '', driverId: '', reason: '', incidentId: presetIncidentId ?? '' },
  })

  useEffect(() => {
    if (open) reset({ busId: '', driverId: '', reason: '', incidentId: presetIncidentId ?? '' })
  }, [open, presetIncidentId, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      tripsApi.replace(tripId, {
        busId: Number(values.busId),
        driverId: Number(values.driverId),
        reason: values.reason,
        incidentId: values.incidentId === '' ? undefined : Number(values.incidentId),
      }),
    onSuccess(newTrip) {
      toast.success('Replacement trip created', {
        description: `Now serving on bus — trip #${newTrip.tripId}`,
      })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      onOpenChange(false)
      navigate(`/trips/${newTrip.tripId}`)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      toast.error(
        axiosErr.response?.data?.title ??
          'Failed to dispatch a replacement bus. The trip may not be in a replaceable state.',
      )
    },
  })

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Dispatch Backup Bus</DialogTitle>
          <DialogDescription>
            The original trip will be cancelled and a new trip created on the replacement bus.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="replace-busId">Bus</Label>
            <Controller
              control={control}
              name="busId"
              render={({ field }) => (
                <select
                  id="replace-busId"
                  className={SELECT_CLASS}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : '')}
                  disabled={mutation.isPending}
                >
                  <option value="">Select an available bus…</option>
                  {busOptions?.map((b) => (
                    <option key={b.busId} value={b.busId}>
                      {b.plateNumber} ({b.capacity} seats{b.isBackup ? ', backup' : ''})
                    </option>
                  ))}
                </select>
              )}
            />
            {errors.busId && <p className="text-xs text-destructive">{errors.busId.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="replace-driverId">Driver</Label>
            <Controller
              control={control}
              name="driverId"
              render={({ field }) => (
                <select
                  id="replace-driverId"
                  className={SELECT_CLASS}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : '')}
                  disabled={mutation.isPending}
                >
                  <option value="">Select a driver…</option>
                  {driverOptions?.items.map((d) => (
                    <option key={d.userId} value={d.userId}>
                      {d.fullName}
                    </option>
                  ))}
                </select>
              )}
            />
            {errors.driverId && <p className="text-xs text-destructive">{errors.driverId.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="replace-incidentId">Related Incident (optional)</Label>
            <Controller
              control={control}
              name="incidentId"
              render={({ field }) => (
                <select
                  id="replace-incidentId"
                  className={SELECT_CLASS}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : '')}
                  disabled={mutation.isPending}
                >
                  <option value="">None</option>
                  {incidentOptions?.items.map((inc) => (
                    <option key={inc.incidentId} value={inc.incidentId}>
                      {/* IncidentType is still an unverified numeric enum (see
                          types/enums.ts) — fall back to the raw value so this
                          degrades gracefully rather than showing "undefined"
                          if that assumption turns out wrong, same as BusStatus
                          and TripStatus did before their phases fixed them. */}
                      #{inc.incidentId} — {INCIDENT_TYPE_LABELS[inc.incidentType] ?? inc.incidentType} ({inc.routeName})
                    </option>
                  ))}
                </select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="replace-reason">Reason</Label>
            <Textarea
              id="replace-reason"
              placeholder="e.g. Bus ABC-1234 broke down near Nasr City Square"
              disabled={mutation.isPending}
              {...register('reason')}
            />
            {errors.reason && <p className="text-xs text-destructive">{errors.reason.message}</p>}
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
              {mutation.isPending ? 'Dispatching…' : 'Dispatch Bus'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
