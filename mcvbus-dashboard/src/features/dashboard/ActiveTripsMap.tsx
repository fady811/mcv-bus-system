/**
 * ActiveTripsMap — MapLibre GL map showing live bus positions.
 *
 * Data: GET /tracking/live — refreshed by SignalR `LocationUpdated` events
 * (queryClient.setQueryData) and a 10 s polling fallback.
 *
 * Marker colour:
 *   green  → delayMinutes ≤ 0  (on time)
 *   amber  → 1–10 minutes late
 *   red    → > 10 minutes late
 *
 * Click a marker → navigate to /trips/:id
 *
 * NOTE: Requires VITE_MAP_STYLE env var pointing to a valid MapLibre style URL.
 * Falls back to the public MapLibre demo tiles (no API key required).
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Map, { Marker, Popup, NavigationControl } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Bus } from 'lucide-react'
import { trackingApi } from '@/api/tracking.api'
import { MAP_STYLE } from '@/lib/constants'
import type { LiveTripDto } from '@/types/api.types'
import { cn } from '@/lib/utils'

// ── Helpers ───────────────────────────────────────────────────────────────

const FALLBACK_STYLE = 'https://demotiles.maplibre.org/style.json'
const MAP_CENTRE     = { latitude: 30.06, longitude: 31.24, zoom: 10 } // Cairo

function markerColour(delayMinutes: number): string {
  if (delayMinutes <= 0)  return 'bg-green-500  shadow-green-500/40'
  if (delayMinutes <= 10) return 'bg-amber-500  shadow-amber-500/40'
  return                           'bg-red-500    shadow-red-500/40'
}

function markerRingColour(delayMinutes: number): string {
  if (delayMinutes <= 0)  return 'ring-green-500/30'
  if (delayMinutes <= 10) return 'ring-amber-500/30'
  return                           'ring-red-500/30'
}

// ── Popup card ────────────────────────────────────────────────────────────

interface TripPopupProps {
  trip: LiveTripDto
  onClose: () => void
  onNavigate: () => void
}

function TripPopupCard({ trip, onClose, onNavigate }: TripPopupProps) {
  return (
    <div className="min-w-[180px] rounded-xl bg-zinc-900 p-3 text-sm shadow-2xl ring-1 ring-white/10">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-semibold text-foreground">{trip.busPlate}</span>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Close"
        >
          ×
        </button>
      </div>
      <p className="text-muted-foreground">{trip.routeName}</p>
      <p className="text-muted-foreground">Driver: {trip.driverName}</p>
      {trip.delayMinutes > 0 && (
        <p className="mt-1 font-medium text-amber-400">
          +{trip.delayMinutes} min delay
        </p>
      )}
      <button
        onClick={onNavigate}
        className="mt-3 w-full rounded-lg bg-primary/20 py-1.5 text-center text-xs font-medium text-primary hover:bg-primary/30"
      >
        View Trip →
      </button>
    </div>
  )
}

// ── ActiveTripsMap ────────────────────────────────────────────────────────

export function ActiveTripsMap() {
  const navigate                = useNavigate()
  const [popupTrip, setPopupTrip] = useState<LiveTripDto | null>(null)

  const { data: trips = [], isLoading } = useQuery({
    queryKey: ['trips', 'live'],
    queryFn:  trackingApi.getLive,
    // 10 s polling fallback; SignalR LocationUpdated keeps cache fresh in real time
    refetchInterval: 10_000,
    staleTime: 5_000,
  })

  const mapStyle = MAP_STYLE || FALLBACK_STYLE

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl">
      <Map
        initialViewState={MAP_CENTRE}
        style={{ width: '100%', height: '100%' }}
        mapStyle={mapStyle}
        attributionControl={false}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {trips.map((trip) => {
          const pos = trip.latestPosition
          if (!pos) return null

          return (
            <Marker
              key={trip.tripId}
              latitude={pos.latitude}
              longitude={pos.longitude}
              onClick={(e) => {
                e.originalEvent.stopPropagation()
                setPopupTrip(trip)
              }}
              style={{ cursor: 'pointer' }}
            >
              {/* Pulsing bus marker */}
              <div
                className={cn(
                  'relative flex h-8 w-8 items-center justify-center rounded-full shadow-lg ring-4',
                  markerColour(trip.delayMinutes),
                  markerRingColour(trip.delayMinutes),
                )}
                title={`${trip.busPlate} — ${trip.routeName}`}
              >
                <Bus className="h-4 w-4 text-white" />
                {/* Outer pulse ring */}
                <span
                  className={cn(
                    'absolute -inset-1 animate-ping rounded-full opacity-20',
                    trip.delayMinutes <= 0 ? 'bg-green-400' :
                    trip.delayMinutes <= 10 ? 'bg-amber-400' : 'bg-red-400',
                  )}
                />
              </div>
            </Marker>
          )
        })}

        {popupTrip?.latestPosition && (
          <Popup
            latitude={popupTrip.latestPosition.latitude}
            longitude={popupTrip.latestPosition.longitude}
            onClose={() => setPopupTrip(null)}
            closeButton={false}
            anchor="bottom"
            offset={20}
          >
            <TripPopupCard
              trip={popupTrip}
              onClose={() => setPopupTrip(null)}
              onNavigate={() => {
                setPopupTrip(null)
                navigate(`/trips/${popupTrip.tripId}`)
              }}
            />
          </Popup>
        )}
      </Map>

      {/* Overlay states */}
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
          <div className="text-sm text-white/60">Loading live positions…</div>
        </div>
      )}

      {!isLoading && trips.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-end justify-center pb-6">
          <div className="rounded-full bg-black/50 px-4 py-1.5 text-xs text-white/50 backdrop-blur-sm">
            No active trips
          </div>
        </div>
      )}
    </div>
  )
}
