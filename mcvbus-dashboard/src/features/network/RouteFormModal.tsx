/**
 * RouteFormModal — create/edit a route with its ordered stop list.
 *
 * Stop list builder: type to search available stops and click to add; drag
 * rows with @dnd-kit/sortable to reorder; set a scheduled time per stop.
 * Map preview shows stop markers connected by a polyline in stop order.
 *
 * Validation mirrors the backend: minimum 2 stops, no duplicate stop within
 * a route, and scheduled times must increase with stop order — enforced
 * here too so the user gets instant feedback instead of a round-trip 422.
 */
import { useEffect, useRef, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import Map, { Marker, Source, Layer } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Plus, Search, X } from 'lucide-react'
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
import { StopFormModal } from './StopFormModal'

// ── Schema ────────────────────────────────────────────────────────────────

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

// ── SortableStopRow ───────────────────────────────────────────────────────

interface SortableStopRowProps {
  stop: { stopId: number; stopName: string; scheduledTime: string }
  index: number
  disabled: boolean
  onTimeChange: (time: string) => void
  onRemove: () => void
}

function SortableStopRow({ stop, index, disabled, onTimeChange, onRemove }: SortableStopRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: stop.stopId })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
    position: isDragging ? 'relative' : undefined,
    zIndex: isDragging ? 10 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 rounded-lg border border-border bg-background/50 px-2 py-1.5 select-none"
    >
      {/* Drag handle — only this element activates the drag */}
      <button
        type="button"
        className="touch-none cursor-grab text-muted-foreground active:cursor-grabbing"
        aria-label={`Drag to reorder ${stop.stopName}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">{index + 1}</span>
      <span className="flex-1 truncate text-sm">{stop.stopName}</span>

      <Input
        type="time"
        value={stop.scheduledTime}
        onChange={(e) => onTimeChange(e.target.value)}
        disabled={disabled}
        className="h-8 w-28"
      />

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0"
        onClick={onRemove}
        aria-label={`Remove ${stop.stopName}`}
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  )
}

// ── RouteFormModal ────────────────────────────────────────────────────────

interface RouteFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  route?: RouteDetail | null
}

export function RouteFormModal({ open, onOpenChange, route }: RouteFormModalProps) {
  const queryClient = useQueryClient()
  const isEdit = !!route

  // Combobox state
  const [stopQuery, setStopQuery] = useState('')
  const [comboOpen, setComboOpen] = useState(false)
  const comboRef = useRef<HTMLDivElement>(null)

  // Nested create-stop modal
  const [createStopOpen, setCreateStopOpen] = useState(false)

  // dnd-kit sensors — require 8px movement to start a drag, preventing
  // accidental drags when clicking the time input or × button.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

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
    setStopQuery('')
    setComboOpen(false)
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

  // Stops not yet added to the route that match the current search query
  const filteredAvailable = (stopOptions?.items ?? [])
    .filter((o) => !stops.some((s) => s.stopId === o.stopId))
    .filter((o) => o.stopName.toLowerCase().includes(stopQuery.toLowerCase()))

  function addStopFromCombo(stop: { stopId: number; stopName: string }) {
    setValue('stops', [...stops, { stopId: stop.stopId, stopName: stop.stopName, scheduledTime: '' }])
    setStopQuery('')
    setComboOpen(false)
  }

  function removeStop(index: number) {
    setValue('stops', stops.filter((_, i) => i !== index))
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (over && active.id !== over.id) {
      const oldIndex = stops.findIndex((s) => s.stopId === active.id)
      const newIndex = stops.findIndex((s) => s.stopId === over.id)
      setValue('stops', arrayMove(stops, oldIndex, newIndex))
    }
  }

  // Map preview data — only stops with known coordinates from stopOptions
  const stopCoords = stops
    .map((s) => stopOptions?.items.find((o) => o.stopId === s.stopId))
    .filter((s): s is NonNullable<typeof s> => !!s)
  const routeLine =
    stopCoords.length >= 2
      ? lineString(stopCoords.map((s) => [s.longitude, s.latitude]))
      : null

  const stopsError = errors.stops?.message ?? (errors.stops as { root?: { message?: string } })?.root?.message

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
          {/* Route details */}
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
              <Label>Stops <span className="text-muted-foreground font-normal">(drag to reorder)</span></Label>
              {stopsError && <p className="text-xs text-destructive">{stopsError}</p>}
            </div>

            {/* Sortable list */}
            <div className="space-y-1.5">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={stops.map((s) => s.stopId)}
                  strategy={verticalListSortingStrategy}
                >
                  {stops.map((s, i) => (
                    <SortableStopRow
                      key={s.stopId}
                      stop={s}
                      index={i}
                      disabled={mutation.isPending}
                      onTimeChange={(time) => {
                        const next = [...stops]
                        next[i] = { ...s, scheduledTime: time }
                        setValue('stops', next)
                      }}
                      onRemove={() => removeStop(i)}
                    />
                  ))}
                </SortableContext>
              </DndContext>

              {stops.length === 0 && (
                <p className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
                  No stops added yet — search below to add one.
                </p>
              )}
            </div>

            {/* Searchable combobox + New Stop button */}
            <div className="flex gap-2">
              <div ref={comboRef} className="relative flex-1">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search existing stops…"
                    value={stopQuery}
                    onFocus={() => setComboOpen(true)}
                    onChange={(e) => {
                      setStopQuery(e.target.value)
                      setComboOpen(true)
                    }}
                    onBlur={() => {
                      // Delay so onMouseDown on a list item can fire first
                      setTimeout(() => setComboOpen(false), 150)
                    }}
                    disabled={mutation.isPending}
                    className="pl-9"
                    autoComplete="off"
                  />
                </div>

                {comboOpen && filteredAvailable.length > 0 && (
                  <div className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-border bg-popover shadow-md">
                    {filteredAvailable.map((stop) => (
                      <button
                        key={stop.stopId}
                        type="button"
                        // Prevent blur from closing the list before click fires
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => addStopFromCombo(stop)}
                        className="flex w-full items-center px-3 py-2 text-sm text-left hover:bg-accent hover:text-accent-foreground"
                      >
                        {stop.stopName}
                      </button>
                    ))}
                  </div>
                )}

                {comboOpen && stopQuery.length > 0 && filteredAvailable.length === 0 && (
                  <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover px-3 py-2 shadow-md">
                    <p className="text-sm text-muted-foreground">
                      No stops match "{stopQuery}".{' '}
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => { setComboOpen(false); setCreateStopOpen(true) }}
                        className="text-primary underline-offset-2 hover:underline"
                      >
                        Create it →
                      </button>
                    </p>
                  </div>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => setCreateStopOpen(true)}
                title="Create a new stop"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New Stop
              </Button>
            </div>

            {/* Nested stop creator — opens on top of this modal */}
            <StopFormModal
              open={createStopOpen}
              onOpenChange={setCreateStopOpen}
              initialName={stopQuery}
              onCreated={(newStop) => {
                addStopFromCombo({ stopId: newStop.stopId, stopName: newStop.stopName })
              }}
            />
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
                  mapStyle={MAP_STYLE}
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
