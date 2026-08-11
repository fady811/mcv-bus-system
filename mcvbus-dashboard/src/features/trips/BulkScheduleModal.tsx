/**
 * BulkScheduleModal — recurring trip schedule (POST /trips/bulk).
 *
 * daysOfWeek uses 0 = Sunday … 6 = Saturday, matching the backend exactly.
 * After a successful (201) response, the create form is replaced by a
 * result summary — "Created N trips, M skipped" with a collapsible list of
 * skip reasons — rather than closing immediately, since the admin needs to
 * see which dates didn't get scheduled and why.
 */
import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { ChevronDown, Plus, X } from 'lucide-react'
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
import { routesApi } from '@/api/routes.api'
import { busesApi } from '@/api/buses.api'
import { usersApi } from '@/api/users.api'
import { tripsApi } from '@/api/trips.api'
import type { ApiError, BulkScheduleResponse } from '@/types/api.types'

const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
]

const idField = (label: string) =>
  z
    .union([z.number(), z.literal('')])
    .refine((v) => v !== '' && v > 0, { message: `${label} is required` })

const schema = z
  .object({
    routeId: idField('Route'),
    busId: idField('Bus'),
    driverId: idField('Driver'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    daysOfWeek: z.array(z.number()).min(1, 'Pick at least one day'),
    departureTime: z.string().regex(/^\d{2}:\d{2}$/, 'Departure time is required'),
  })
  .refine((v) => v.endDate >= v.startDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  })
type FormValues = z.infer<typeof schema>

const SELECT_CLASS =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50'

interface BulkScheduleModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function BulkScheduleModal({ open, onOpenChange }: BulkScheduleModalProps) {
  const queryClient = useQueryClient()
  const [skipDates, setSkipDates] = useState<string[]>([])
  const [skipDateInput, setSkipDateInput] = useState('')
  const [result, setResult] = useState<BulkScheduleResponse | null>(null)
  const [skippedOpen, setSkippedOpen] = useState(false)

  const { data: routeOptions } = useQuery({
    queryKey: ['routes', 'all'],
    queryFn: () => routesApi.list({ pageSize: 200, isActive: true }),
    enabled: open,
  })
  const { data: busOptions } = useQuery({
    queryKey: ['buses', 'all'],
    queryFn: () => busesApi.list({ pageSize: 200 }),
    enabled: open,
  })
  const { data: driverOptions } = useQuery({
    queryKey: ['users', { role: 'Driver', isActive: true }],
    queryFn: () => usersApi.list({ role: 'Driver', isActive: true, pageSize: 200 }),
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
    defaultValues: {
      routeId: '',
      busId: '',
      driverId: '',
      startDate: '',
      endDate: '',
      daysOfWeek: [],
      departureTime: '',
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        routeId: '',
        busId: '',
        driverId: '',
        startDate: '',
        endDate: '',
        daysOfWeek: [],
        departureTime: '',
      })
      setSkipDates([])
      setSkipDateInput('')
      setResult(null)
      setSkippedOpen(false)
    }
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      tripsApi.bulkCreate({
        routeId: Number(values.routeId),
        busId: Number(values.busId),
        driverId: Number(values.driverId),
        startDate: values.startDate,
        endDate: values.endDate,
        daysOfWeek: values.daysOfWeek,
        departureTime: values.departureTime,
        skipDates: skipDates.length > 0 ? skipDates : undefined,
      }),
    onSuccess(data) {
      setResult(data)
      toast.success(`Bulk schedule created: ${data.created} trips`)
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      const apiErrors = axiosErr.response?.data?.errors
      if (apiErrors) {
        Object.values(apiErrors).forEach((messages) => toast.error(messages[0]))
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to create bulk schedule.')
    },
  })

  function addSkipDate() {
    if (!skipDateInput || skipDates.includes(skipDateInput)) return
    setSkipDates([...skipDates, skipDateInput].sort())
    setSkipDateInput('')
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Schedule Trips</DialogTitle>
          <DialogDescription>
            Create recurring trips across a date range on chosen weekdays.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <p className="text-sm text-foreground">
              Created <span className="font-semibold">{result.created}</span> trip
              {result.created === 1 ? '' : 's'}.{' '}
              {result.skipped.length > 0 && (
                <span className="text-muted-foreground">{result.skipped.length} date(s) skipped.</span>
              )}
            </p>

            {result.skipped.length > 0 && (
              <div className="rounded-lg border border-border">
                <button
                  type="button"
                  onClick={() => setSkippedOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium"
                >
                  Skipped dates
                  <ChevronDown className={skippedOpen ? 'h-4 w-4 rotate-180 transition-transform' : 'h-4 w-4 transition-transform'} />
                </button>
                {skippedOpen && (
                  <ul className="space-y-1 border-t border-border px-3 py-2 text-xs text-muted-foreground">
                    {result.skipped.map((s) => (
                      <li key={s.date} className="flex justify-between gap-2">
                        <span>{s.date}</span>
                        <span>{s.reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="bulk-routeId">Route</Label>
              <Controller
                control={control}
                name="routeId"
                render={({ field }) => (
                  <select
                    id="bulk-routeId"
                    className={SELECT_CLASS}
                    value={field.value}
                    onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : '')}
                    disabled={mutation.isPending}
                  >
                    <option value="">Select a route…</option>
                    {routeOptions?.items.map((r) => (
                      <option key={r.routeId} value={r.routeId}>
                        {r.routeName} ({r.direction === 1 ? '→ MCV' : 'MCV →'})
                      </option>
                    ))}
                  </select>
                )}
              />
              {errors.routeId && <p className="text-xs text-destructive">{errors.routeId.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="bulk-busId">Bus</Label>
                <Controller
                  control={control}
                  name="busId"
                  render={({ field }) => (
                    <select
                      id="bulk-busId"
                      className={SELECT_CLASS}
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : '')}
                      disabled={mutation.isPending}
                    >
                      <option value="">Select a bus…</option>
                      {busOptions?.items.map((b) => (
                        <option key={b.busId} value={b.busId}>
                          {b.plateNumber}
                        </option>
                      ))}
                    </select>
                  )}
                />
                {errors.busId && <p className="text-xs text-destructive">{errors.busId.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bulk-driverId">Driver</Label>
                <Controller
                  control={control}
                  name="driverId"
                  render={({ field }) => (
                    <select
                      id="bulk-driverId"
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
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="startDate">Start Date</Label>
                <Input id="startDate" type="date" disabled={mutation.isPending} {...register('startDate')} />
                {errors.startDate && <p className="text-xs text-destructive">{errors.startDate.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="endDate">End Date</Label>
                <Input id="endDate" type="date" disabled={mutation.isPending} {...register('endDate')} />
                {errors.endDate && <p className="text-xs text-destructive">{errors.endDate.message}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="departureTime">Departure Time</Label>
              <Input id="departureTime" type="time" disabled={mutation.isPending} {...register('departureTime')} />
              {errors.departureTime && (
                <p className="text-xs text-destructive">{errors.departureTime.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Days of Week</Label>
              <Controller
                control={control}
                name="daysOfWeek"
                render={({ field }) => (
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((d) => {
                      const checked = field.value.includes(d.value)
                      return (
                        <button
                          key={d.value}
                          type="button"
                          disabled={mutation.isPending}
                          onClick={() =>
                            field.onChange(
                              checked
                                ? field.value.filter((v) => v !== d.value)
                                : [...field.value, d.value],
                            )
                          }
                          className={
                            checked
                              ? 'rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground'
                              : 'rounded-full border border-input px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground'
                          }
                        >
                          {d.label}
                        </button>
                      )
                    })}
                  </div>
                )}
              />
              {errors.daysOfWeek && (
                <p className="text-xs text-destructive">{errors.daysOfWeek.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Skip Dates (optional)</Label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={skipDateInput}
                  onChange={(e) => setSkipDateInput(e.target.value)}
                  disabled={mutation.isPending}
                />
                <Button type="button" variant="outline" onClick={addSkipDate} disabled={!skipDateInput}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add
                </Button>
              </div>
              {skipDates.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {skipDates.map((d) => (
                    <span
                      key={d}
                      className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-muted-foreground"
                    >
                      {d}
                      <button
                        type="button"
                        onClick={() => setSkipDates(skipDates.filter((s) => s !== d))}
                        aria-label={`Remove ${d}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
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
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Creating…' : 'Create Schedule'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
