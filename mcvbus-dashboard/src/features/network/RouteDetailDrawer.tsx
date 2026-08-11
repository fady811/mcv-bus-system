/** RouteDetailDrawer — right slide-over: ordered stop list + map, from GET /routes/{id}. */
import { useQuery } from '@tanstack/react-query'
import Map, { Marker, Source, Layer } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Clock } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { routesApi } from '@/api/routes.api'
import { stopsApi } from '@/api/stops.api'
import { MAP_STYLE } from '@/lib/constants'
import { lineString } from '@/lib/geo'

const FALLBACK_STYLE = 'https://demotiles.maplibre.org/style.json'

interface RouteDetailDrawerProps {
  routeId: number | null
  onOpenChange: (open: boolean) => void
}

export function RouteDetailDrawer({ routeId, onOpenChange }: RouteDetailDrawerProps) {
  const { data: route, isLoading } = useQuery({
    queryKey: ['routes', routeId],
    queryFn: () => routesApi.getById(routeId!),
    enabled: routeId !== null,
  })

  // RouteDetailDto carries stopId/name/order/time but not lat/lng — join
  // against the Stops list to plot markers + polyline.
  const { data: stopList } = useQuery({
    queryKey: ['stops', 'all'],
    queryFn: () => stopsApi.list({ pageSize: 200 }),
    enabled: routeId !== null,
  })

  const stops = route ? [...route.stops].sort((a, b) => a.stopOrder - b.stopOrder) : []
  const stopCoords = stops
    .map((s) => stopList?.items.find((o) => o.stopId === s.stopId))
    .filter((s): s is NonNullable<typeof s> => !!s)
  const routeLine = stopCoords.length >= 2
    ? lineString(stopCoords.map((s) => [s.longitude, s.latitude]))
    : null

  const mapStyle = MAP_STYLE || FALLBACK_STYLE

  return (
    <Sheet open={routeId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{route?.routeName ?? 'Route detail'}</SheetTitle>
          <SheetDescription>
            {route && (route.direction === 1 ? 'Inbound (→ MCV)' : 'Outbound (MCV →)')}
          </SheetDescription>
        </SheetHeader>

        {isLoading ? (
          <div className="mt-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : route ? (
          <div className="mt-4 flex-1 space-y-4">
            <div className="h-48 w-full overflow-hidden rounded-xl border border-border">
              <Map
                initialViewState={
                  stopCoords[0]
                    ? { latitude: stopCoords[0].latitude, longitude: stopCoords[0].longitude, zoom: 10 }
                    : { latitude: 30.06, longitude: 31.24, zoom: 9 }
                }
                style={{ width: '100%', height: '100%' }}
                mapStyle={mapStyle}
                attributionControl={false}
                interactive={false}
              >
                {routeLine && (
                  <Source id="route-detail-line" type="geojson" data={routeLine}>
                    <Layer
                      id="route-detail-line-layer"
                      type="line"
                      paint={{ 'line-color': '#f59e0b', 'line-width': 3 }}
                    />
                  </Source>
                )}
                {stopCoords.map((s, i) => (
                  <Marker key={s.stopId} latitude={s.latitude} longitude={s.longitude}>
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white ring-2 ring-white/40">
                      {i + 1}
                    </div>
                  </Marker>
                ))}
              </Map>
            </div>

            <ol className="space-y-2">
              {stops.map((s, i) => (
                <li
                  key={s.routeStopId}
                  className="flex items-center gap-3 rounded-lg border border-border bg-background/50 px-3 py-2"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-xs font-semibold text-amber-400">
                    {i + 1}
                  </span>
                  <span className="flex-1 truncate text-sm">{s.stopName}</span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {s.scheduledTime}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
