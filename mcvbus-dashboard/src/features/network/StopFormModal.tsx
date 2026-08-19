/**
 * StopFormModal — create/edit a bus stop.
 *
 * Map picker: click anywhere on the map to set latitude/longitude.
 * Geofence radius: slider (100–2000 m) with a live circle preview around
 * the picked point, drawn as a GeoJSON source/layer (see lib/geo.ts).
 */
import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import Map, { Marker, Source, Layer, NavigationControl } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MapPin } from 'lucide-react'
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
import { stopsApi } from '@/api/stops.api'
import { MAP_STYLE } from '@/lib/constants'
import { circlePolygon } from '@/lib/geo'
import type { ApiError, StopDto } from '@/types/api.types'


const MAP_CENTRE = { latitude: 30.06, longitude: 31.24, zoom: 10 } // Cairo

const schema = z.object({
  stopName: z.string().min(1, 'Stop name is required'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  geofenceRadius: z.number().min(100, 'Minimum 100 m').max(2000, 'Maximum 2000 m'),
})
type FormValues = z.infer<typeof schema>

interface StopFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Present when editing; absent when creating */
  stop?: StopDto | null
  /** Called with the newly-created stop right after POST /stops succeeds */
  onCreated?: (stop: StopDto) => void
  /** Pre-fill the stop name field (e.g. when opened from RouteFormModal) */
  initialName?: string
}

export function StopFormModal({ open, onOpenChange, stop, onCreated, initialName }: StopFormModalProps) {
  const queryClient = useQueryClient()
  const isEdit = !!stop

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
    defaultValues: { stopName: '', latitude: 30.06, longitude: 31.24, geofenceRadius: 500 },
  })

  const [markerSet, setMarkerSet] = useState(false)
  const latitude = watch('latitude')
  const longitude = watch('longitude')
  const geofenceRadius = watch('geofenceRadius')

  useEffect(() => {
    if (!open) return
    if (stop) {
      reset({
        stopName: stop.stopName,
        latitude: stop.latitude,
        longitude: stop.longitude,
        geofenceRadius: stop.geofenceRadius,
      })
      setMarkerSet(true)
    } else {
      reset({ stopName: initialName ?? '', latitude: 30.06, longitude: 31.24, geofenceRadius: 500 })
      setMarkerSet(false)
    }
  }, [open, stop, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      isEdit ? stopsApi.update(stop!.stopId, values) : stopsApi.create(values),
    onSuccess(created) {
      toast.success(isEdit ? 'Stop updated' : 'Stop created')
      queryClient.invalidateQueries({ queryKey: ['stops'] })
      if (!isEdit) onCreated?.(created)
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      const apiErrors = axiosErr.response?.data?.errors
      if (axiosErr.response?.status === 422 && apiErrors) {
        const fieldMap: Record<string, keyof FormValues> = {
          stopname: 'stopName',
          latitude: 'latitude',
          longitude: 'longitude',
          geofenceradius: 'geofenceRadius',
        }
        Object.entries(apiErrors).forEach(([field, messages]) => {
          const key = fieldMap[field.toLowerCase()]
          if (key) {
            setError(key, { message: messages[0] })
          } else {
            toast.error(messages[0])
          }
        })
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to save stop.')
    },
  })

const circle = markerSet ? circlePolygon(longitude, latitude, geofenceRadius) : null

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Stop' : 'Add Stop'}</DialogTitle>
          <DialogDescription>
            Click on the map to set the stop location, then adjust the geofence radius.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit((v) => mutation.mutate(v))}
          noValidate
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="stopName">Stop Name</Label>
            <Input
              id="stopName"
              placeholder="e.g. Nasr City Square"
              disabled={mutation.isPending}
              {...register('stopName')}
            />
            {errors.stopName && (
              <p className="text-xs text-destructive">{errors.stopName.message}</p>
            )}
          </div>

          {/* Map picker */}
          <div className="space-y-1.5">
            <Label>Location</Label>
            <div className="relative h-64 w-full overflow-hidden rounded-xl border border-border">
              <Map
                initialViewState={
                  markerSet ? { latitude, longitude, zoom: 13 } : MAP_CENTRE
                }
                style={{ width: '100%', height: '100%' }}
                mapStyle={MAP_STYLE}
                attributionControl={false}
                onClick={(e) => {
                  setValue('latitude', e.lngLat.lat, { shouldValidate: true })
                  setValue('longitude', e.lngLat.lng, { shouldValidate: true })
                  setMarkerSet(true)
                }}
                cursor="crosshair"
              >
                <NavigationControl position="top-right" showCompass={false} />
                {circle && (
                  <Source id="geofence-preview" type="geojson" data={circle}>
                    <Layer
                      id="geofence-fill"
                      type="fill"
                      paint={{ 'fill-color': '#f59e0b', 'fill-opacity': 0.15 }}
                    />
                    <Layer
                      id="geofence-outline"
                      type="line"
                      paint={{ 'line-color': '#f59e0b', 'line-width': 2 }}
                    />
                  </Source>
                )}
                {markerSet && (
                  <Marker latitude={latitude} longitude={longitude}>
                    <MapPin className="h-7 w-7 -translate-y-3 fill-amber-500 text-amber-600" />
                  </Marker>
                )}
              </Map>
              {!markerSet && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/40">
                  <span className="rounded-full bg-background/70 border border-border px-3 py-1 text-xs text-muted-foreground backdrop-blur-sm">
                    Click the map to place the stop
                  </span>
                </div>
              )}
            </div>
            {(errors.latitude || errors.longitude) && (
              <p className="text-xs text-destructive">A valid location is required.</p>
            )}
          </div>

          {/* Coordinates (read-only, mirror the map click) */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Latitude</Label>
              <Input value={latitude.toFixed(6)} readOnly disabled className="font-mono text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label>Longitude</Label>
              <Input value={longitude.toFixed(6)} readOnly disabled className="font-mono text-sm" />
            </div>
          </div>

          {/* Geofence radius slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="geofenceRadius">Geofence Radius</Label>
              <span className="text-sm font-medium tabular-nums text-foreground">
                {geofenceRadius} m
              </span>
            </div>
            <Controller
              control={control}
              name="geofenceRadius"
              render={({ field }) => (
                <input
                  id="geofenceRadius"
                  type="range"
                  min={100}
                  max={2000}
                  step={50}
                  value={field.value}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  disabled={mutation.isPending}
                  className="w-full accent-primary"
                />
              )}
            />
            {errors.geofenceRadius && (
              <p className="text-xs text-destructive">{errors.geofenceRadius.message}</p>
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
            <Button type="submit" disabled={mutation.isPending || !markerSet}>
              {mutation.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Stop'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
