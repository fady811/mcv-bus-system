/**
 * RouteFormModal — create/edit a route with its ordered stop list.
 *
 * Stop list builder: pick a stop from a dropdown (populated from GET /stops)
 * to append it, drag rows to reorder (native HTML5 drag-and-drop — no extra
 * dependency), set a scheduled time per stop. Map preview shows stop
 * markers connected by a polyline in stop order.
 *
 * Validation mirrors the backend: minimum 2 stops, no duplicate stop within
 * a route, and scheduled times must increase with stop order — enforced
 * here too so the user gets instant feedback instead of a round-trip 422.
 */
import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import Map, { Marker, Source, Layer } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { GripVertical, Plus, X } from 'lucide-react'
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
import { routesApi } from '@/api/routes.api'
import { stopsApi } from '@/api/stops.api'
import { MAP_STYLE } from '@/lib/constants'
import { lineString } from '@/lib/geo'
import type { ApiError, RouteDetail, SaveRouteStopItem } from '@/types/api.types'

const FALLBACK_STYLE = 'https://demotiles.maplibre.org/style.json'

const stopRowSchema = z.object({
  stopId: z.number(),
  stopName: z.string(),
  scheduledTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm'),
})

const schema = z
  .object({
    routeName: z.string().min(1, 'Route name is required'),
    direction: z.union([z.literal(1), z.literal(2)]),
    isActive: z.boolean(),
    stops: z.array(stopRowSchema).min(2, 'Add at least 2 stops'),
  })
  .refine(
    (v) => new Set(v.stops.map((s) => s.stopId)).size === v.stops.length,
    { message: 'Each stop can only appear once in a route', path: ['stops'] },
  )
  .refine(
    (v) => v.stops.every((s, i) => i === 0 || s.scheduledTime > v.stops[i - 1].scheduledTime),
    { message: 'Scheduled times must increase with stop order', path: ['stops'] },
  )

type FormValues = z.infer<typeof schema>

interface RouteFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  route?: RouteDetail | null
}

export function RouteFormModal({ open, onOpenChange, route }: RouteFormModalProps) {
  const queryClient = useQueryClient()
  const isEdit = !!route
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [addStopId, setAddStopId] = useState('')

  const { data: stopOptions } = useQuery({
    queryKey: ['stops', 'all'],
    queryFn: () => stopsApi.list({ pageSize: 200 }),
    enabled: open,
  })

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { routeName: '', direction: 1, isActive: true, stops: [] },
  })

  const stops = watch('stops')

  useEffect(() => {
    if (!open) return
    if (route) {
      reset({
        routeName: route.routeName,
        direction: route.direction,
        isActive: route.isActive,
        stops: [...route.stops]
          .sort((a, b) => a.stopOrder - b.stopOrder)
          .map((s) => ({ stopId: s.stopId, stopName: s.stopName, scheduledTime: s.scheduledTime })),
      })
    } else {
      reset({ routeName: '', direction: 1, isActive: true, stops: [] })
    }
  }, [open, route, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const body = {
        routeName: values.routeName,
        direction: values.direction,
        isActive: values.isActive,
        stops: values.stops.map(
          (s, i): SaveRouteStopItem => ({
            stopId: s.stopId,
            stopOrder: i + 1,
            scheduledTime: s.scheduledTime,
          }),
        ),
      }
      return isEdit ? routesApi.update(route!.routeId, body) : routesApi.create(body)
    },
    onSuccess() {
      toast.success(isEdit ? 'Route updated' : 'Route created')
      queryClient.invalidateQueries({ queryKey: ['routes'] })
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        toast.error(
          axiosErr.response.data?.title ??
            'This route has an active trip and cannot be modified right now.',
        )
        return
      }
      const apiErrors = axiosErr.response?.data?.errors
      if (axiosErr.response?.status === 422 && apiErrors) {
        Object.entries(apiErrors).forEach(([field, messages]) => {
          if (field.toLowerCase() === 'routename') {
            setError('routeName', { message: messages[0] })
          } else {
            toast.error(messages[0])
          }
        })
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to save route.')
    },
  })

  function addStop() {
    if (!addStopId) return
    const id = Number(addStopId)
    if (stops.some((s) => s.stopId === id)) {
      toast.error('That stop is already in the route.')
      return
    }
    const stop = stopOptions?.items.find((s) => s.stopId === id)
    if (!stop) return
    setValue('stops', [...stops, { stopId: stop.stopId, stopName: stop.stopName, scheduledTime: '' }])
    setAddStopId('')
  }

  function removeStop(index: number) {
    setValue('stops', stops.filter((_, i) => i !== index))
  }

  function reorder(from: number, to: number) {
    if (from === to) return
    const next = [...stops]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    setValue('stops', next)
  }

  // Map preview data — only stops with known coordinates from stopOptions
  const stopCoords = stops
    .map((s) => stopOptions?.items.find((o) => o.stopId === s.stopId))
    .filter((s): s is NonNullable<typeof s> => !!s)
  const routeLine =
    stopCoords.length >= 2
      ? lineString(stopCoords.map((s) => [s.longitude, s.latitude]))
      : null

  const mapStyle = MAP_STYLE || FALLBACK_STYLE
  const stopsError = errors.stops?.message ?? errors.stops?.root?.message

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Route' : 'Add Route'}</DialogTitle>
          <DialogDescription>
            Build the ordered stop list — scheduled times must increase along the route.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="routeName">Route Name</Label>
              <Input
                id="routeName"
                placeholder="e.g. Nasr City - MCV"
                disabled={mutation.isPending}
                {...register('routeName')}
              />
              {errors.routeName && (
                <p className="text-xs text-destructive">{errors.routeName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Direction</Label>
              <Controller
                control={control}
                name="direction"
                render={({ field }) => (
                  <div className="flex gap-4 pt-2">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        checked={field.value === 1}
                        onChange={() => field.onChange(1)}
                        disabled={mutation.isPending}
                      />
                      Inbound (→ MCV)
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        checked={field.value === 2}
                        onChange={() => field.onChange(2)}
                        disabled={mutation.isPending}
                      />
                      Outbound (MCV →)
                    </label>
                  </div>
                )}
              />
            </div>
          </div>

          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <label className="flex w-fit items-center gap-2 text-sm">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(!!v)}
                  disabled={mutation.isPending}
                />
                Active
              </label>
            )}
          />

          {/* Ordered stop list builder */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Stops (drag to reorder)</Label>
              {stopsError && <p className="text-xs text-destructive">{stopsError}</p>}
            </div>

            <div className="space-y-1.5">
              {stops.map((s, i) => (
                <div
                  key={s.stopId}
                  draggable
                  onDragStart={() => setDragIndex(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null) reorder(dragIndex, i)
                    setDragIndex(null)
                  }}
                  className="flex items-center gap-2 rounded-lg border border-border bg-background/50 px-2 py-1.5"
                >
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" />
                  <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="flex-1 truncate text-sm">{s.stopName}</span>
                  <Input
                    type="time"
                    value={s.scheduledTime}
                    onChange={(e) => {
                      const next = [...stops]
                      next[i] = { ...s, scheduledTime: e.target.value }
                      setValue('stops', next)
                    }}
                    disabled={mutation.isPending}
                    className="h-8 w-28"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => removeStop(i)}
                    aria-label={`Remove ${s.stopName}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {stops.length === 0 && (
                <p className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
                  No stops added yet.
                </p>
              )}
            </div>

            {/* Add stop */}
            <div className="flex gap-2">
              <select
                className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={addStopId}
                onChange={(e) => setAddStopId(e.target.value)}
                disabled={mutation.isPending}
              >
                <option value="">Select a stop to add…</option>
                {stopOptions?.items
                  .filter((o) => !stops.some((s) => s.stopId === o.stopId))
                  .map((o) => (
                    <option key={o.stopId} value={o.stopId}>
                      {o.stopName}
                    </option>
                  ))}
              </select>
              <Button type="button" variant="outline" onClick={addStop} disabled={!addStopId}>
                <Plus className="mr-1.5 h-4 w-4" />
                Add
              </Button>
            </div>
          </div>

          {/* Map preview */}
          {routeLine && (
            <div className="space-y-1.5">
              <Label>Preview</Label>
              <div className="h-56 w-full overflow-hidden rounded-xl border border-border">
                <Map
                  initialViewState={{
                    latitude: stopCoords[0].latitude,
                    longitude: stopCoords[0].longitude,
                    zoom: 10,
                  }}
                  style={{ width: '100%', height: '100%' }}
                  mapStyle={mapStyle}
                  attributionControl={false}
                  interactive={false}
                >
                  <Source id="route-preview" type="geojson" data={routeLine}>
                    <Layer
                      id="route-line"
                      type="line"
                      paint={{ 'line-color': '#f59e0b', 'line-width': 3 }}
                    />
                  </Source>
                  {stopCoords.map((s, i) => (
                    <Marker key={s.stopId} latitude={s.latitude} longitude={s.longitude}>
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white ring-2 ring-white/40">
                        {i + 1}
                      </div>
                    </Marker>
                  ))}
                </Map>
              </div>
            </div>
          )}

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
              {mutation.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Route'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
