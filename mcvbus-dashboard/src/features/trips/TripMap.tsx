/**
 * TripMap — animated live marker, GPS trail polyline, stop markers with
 * geofence circles.
 *
 * Live position comes from the parent (TripDetailPage) via the `livePosition`
 * prop, fed by the page's `LocationUpdated` SignalR subscription — the map
 * itself doesn't own the socket (React_Standards.md §9: subscribe per page,
 * not per component, to avoid duplicate group joins). Falls back to the most
 * recent point in the fetched GPS trail when no live update has arrived yet.
 */
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import Map, { Marker, Source, Layer } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Bus } from 'lucide-react'
import { LivePulseRing } from '@/components/shared/LivePulseRing'
import { tripsApi } from '@/api/trips.api'
import { routesApi } from '@/api/routes.api'
import { stopsApi } from '@/api/stops.api'
import { MAP_STYLE } from '@/lib/constants'
import { circlePolygon, lineString } from '@/lib/geo'
import { TripStatus } from '@/types/enums'

const FALLBACK_STYLE = 'https://demotiles.maplibre.org/style.json'
const MAP_CENTRE = { latitude: 30.06, longitude: 31.24, zoom: 11 }

interface LivePosition {
  latitude: number
  longitude: number
  heading?: number | null
}

interface TripMapProps {
  tripId: number
  routeId: number
  status: TripStatus
  livePosition: LivePosition | null
}

export function TripMap({ tripId, routeId, status, livePosition }: TripMapProps) {
  const { data: route } = useQuery({
    queryKey: ['routes', routeId],
    queryFn: () => routesApi.getById(routeId),
  })
  const { data: stopList } = useQuery({
    queryKey: ['stops', 'all'],
    queryFn: () => stopsApi.list({ pageSize: 200 }),
  })
  const { data: trail = [] } = useQuery({
    queryKey: ['trips', tripId, 'locations'],
    queryFn: () => tripsApi.getLocations(tripId, { simplify: true }),
  })

  const stopCoords = useMemo(
    () =>
      (route?.stops ?? [])
        .slice()
        .sort((a, b) => a.stopOrder - b.stopOrder)
        .map((s) => stopList?.items.find((o) => o.stopId === s.stopId))
        .filter((s): s is NonNullable<typeof s> => !!s),
    [route, stopList],
  )

  const trailLine = trail.length >= 2 ? lineString(trail.map((p) => [p.longitude, p.latitude])) : null

  const geofenceCircles = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: stopCoords.map((s) => circlePolygon(s.longitude, s.latitude, s.geofenceRadius)),
    }),
    [stopCoords],
  )

  // Prefer the live SignalR position; fall back to the last fetched trail point.
  const markerPos: LivePosition | null =
    livePosition ?? (trail.length > 0 ? trail[trail.length - 1] : null)

  const isLive = status === TripStatus.InProgress || status === TripStatus.Stale
  const centre = markerPos ?? (stopCoords[0] ? { latitude: stopCoords[0].latitude, longitude: stopCoords[0].longitude } : MAP_CENTRE)
  const mapStyle = MAP_STYLE || FALLBACK_STYLE

  return (
    <div className="h-full w-full overflow-hidden rounded-2xl">
      <Map
        initialViewState={{ ...centre, zoom: 13 }}
        style={{ width: '100%', height: '100%' }}
        mapStyle={mapStyle}
        attributionControl={false}
      >
        {stopCoords.length > 0 && (
          <Source id="trip-geofences" type="geojson" data={geofenceCircles}>
            <Layer id="trip-geofence-fill" type="fill" paint={{ 'fill-color': '#f59e0b', 'fill-opacity': 0.1 }} />
            <Layer id="trip-geofence-outline" type="line" paint={{ 'line-color': '#f59e0b', 'line-width': 1.5 }} />
          </Source>
        )}

        {trailLine && (
          <Source id="trip-trail" type="geojson" data={trailLine}>
            <Layer id="trip-trail-line" type="line" paint={{ 'line-color': '#3b82f6', 'line-width': 3 }} />
          </Source>
        )}

        {stopCoords.map((s, i) => (
          <Marker key={s.stopId} latitude={s.latitude} longitude={s.longitude}>
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white ring-2 ring-white/40">
              {i + 1}
            </div>
          </Marker>
        ))}

        {markerPos && (
          <Marker latitude={markerPos.latitude} longitude={markerPos.longitude}>
            <div className="relative flex h-9 w-9 items-center justify-center">
              {isLive && (
                <LivePulseRing colour="green" size={36} className="absolute inset-0" />
              )}
              <div className="relative flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 shadow-lg ring-2 ring-white/40">
                <Bus className="h-3.5 w-3.5 text-white" />
              </div>
            </div>
          </Marker>
        )}
      </Map>
    </div>
  )
}
