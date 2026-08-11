/**
 * TripFormFields — shared route / bus / driver / date+time pickers used by
 * both TripScheduleModal (create) and EditTripModal (edit). Kept separate
 * from either modal so the 409/422 error-handling — which differs between
 * create and edit — doesn't get tangled up with field rendering.
 *
 * Bus picker is scoped to `GET /buses/available?at=<scheduledStart>` so it
 * only offers buses with no conflicting trip at the chosen time; it re-queries
 * whenever the date/time field changes. Driver picker uses
 * `GET /users?role=Driver&isActive=true`.
 */
import { Controller, type Control, type FieldErrors } from 'react-hook-form'
import { useQuery } from '@tanstack/react-query'
import { Label } from '@/components/ui/label'
import { routesApi } from '@/api/routes.api'
import { busesApi } from '@/api/buses.api'
import { usersApi } from '@/api/users.api'

export interface TripFormValues {
  routeId: number | ''
  busId: number | ''
  driverId: number | ''
  /** Combined date+time, "YYYY-MM-DDTHH:mm" (datetime-local format) */
  scheduledStartLocal: string
}

interface TripFormFieldsProps {
  control: Control<TripFormValues>
  errors: FieldErrors<TripFormValues>
  disabled?: boolean
  /** Field-level conflict messages from a 409 RESOURCE_DOUBLE_BOOKED response */
  busConflict?: string
  driverConflict?: string
}

const SELECT_CLASS =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50'

export function TripFormFields({
  control,
  errors,
  disabled,
  busConflict,
  driverConflict,
}: TripFormFieldsProps) {
  const { data: routeOptions } = useQuery({
    queryKey: ['routes', 'all'],
    queryFn: () => routesApi.list({ pageSize: 200, isActive: true }),
  })

  const { data: driverOptions } = useQuery({
    queryKey: ['users', { role: 'Driver', isActive: true }],
    queryFn: () => usersApi.list({ role: 'Driver', isActive: true, pageSize: 200 }),
  })

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="scheduledStartLocal">Date &amp; Time</Label>
        <Controller
          control={control}
          name="scheduledStartLocal"
          render={({ field }) => (
            <input
              id="scheduledStartLocal"
              type="datetime-local"
              className={SELECT_CLASS}
              value={field.value}
              onChange={(e) => field.onChange(e.target.value)}
              disabled={disabled}
            />
          )}
        />
        {errors.scheduledStartLocal && (
          <p className="text-xs text-destructive">{errors.scheduledStartLocal.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="routeId">Route</Label>
        <Controller
          control={control}
          name="routeId"
          render={({ field }) => (
            <select
              id="routeId"
              className={SELECT_CLASS}
              value={field.value}
              onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : '')}
              disabled={disabled}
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

      <TripFormFieldsBusPicker
        control={control}
        disabled={disabled}
        error={errors.busId?.message}
        conflict={busConflict}
      />

      <div className="space-y-1.5">
        <Label htmlFor="driverId">Driver</Label>
        <Controller
          control={control}
          name="driverId"
          render={({ field }) => (
            <select
              id="driverId"
              className={SELECT_CLASS}
              value={field.value}
              onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : '')}
              disabled={disabled}
            >
              <option value="">Select a driver…</option>
              {driverOptions?.items.map((d) => (
                <option key={d.userId} value={d.userId}>
                  {d.fullName} ({d.employeeNumber})
                </option>
              ))}
            </select>
          )}
        />
        {(errors.driverId || driverConflict) && (
          <p className="text-xs text-destructive">{driverConflict ?? errors.driverId?.message}</p>
        )}
      </div>
    </div>
  )
}

// ── Bus picker — depends on the selected date/time, so it's a separate
// sub-component that can `watch` scheduledStartLocal via react-hook-form's
// Controller render prop without re-rendering the whole form on every field. ──

function TripFormFieldsBusPicker({
  control,
  disabled,
  error,
  conflict,
}: {
  control: Control<TripFormValues>
  disabled?: boolean
  error?: string
  conflict?: string
}) {
  return (
    <Controller
      control={control}
      name="scheduledStartLocal"
      render={({ field: dateField }) => (
        <Controller
          control={control}
          name="busId"
          render={({ field: busField }) => (
            <BusSelect
              scheduledStartLocal={dateField.value}
              value={busField.value}
              onChange={busField.onChange}
              disabled={disabled}
              error={error}
              conflict={conflict}
            />
          )}
        />
      )}
    />
  )
}

function BusSelect({
  scheduledStartLocal,
  value,
  onChange,
  disabled,
  error,
  conflict,
}: {
  scheduledStartLocal: string
  value: number | ''
  onChange: (v: number | '') => void
  disabled?: boolean
  error?: string
  conflict?: string
}) {
  const at = scheduledStartLocal ? new Date(scheduledStartLocal).toISOString() : undefined

  const { data: busOptions, isFetching } = useQuery({
    queryKey: ['buses', 'available', at],
    queryFn: () => busesApi.available(at!),
    enabled: !!at,
  })

  return (
    <div className="space-y-1.5">
      <Label htmlFor="busId">Bus</Label>
      <select
        id="busId"
        className={SELECT_CLASS}
        value={value}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}
        disabled={disabled || !at}
      >
        <option value="">
          {!at ? 'Pick a date & time first…' : isFetching ? 'Loading available buses…' : 'Select a bus…'}
        </option>
        {busOptions?.map((b) => (
          <option key={b.busId} value={b.busId}>
            {b.plateNumber} ({b.capacity} seats{b.isBackup ? ', backup' : ''})
          </option>
        ))}
      </select>
      {(error || conflict) && (
        <p className="text-xs text-destructive">{conflict ?? error}</p>
      )}
    </div>
  )
}
