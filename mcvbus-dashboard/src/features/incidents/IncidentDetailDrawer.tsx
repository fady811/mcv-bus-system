/**
 * IncidentDetailDrawer — right slide-over: map pin, incident description,
 * trip/route/driver info, resolution section, and a "Dispatch Backup Bus"
 * CTA that opens Phase 5's ReplaceBusModal (reused as-is — it already
 * accepts a `presetIncidentId` for exactly this call site).
 */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import Map, { Marker } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MapPin, CheckCircle2 } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { StatusChip } from '@/components/shared/StatusChip'
import { ResolveModal } from './ResolveModal'
import { ReplaceBusModal } from '@/features/trips/ReplaceBusModal'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS, MAP_STYLE } from '@/lib/constants'
import { incidentsApi } from '@/api/incidents.api'

const FALLBACK_STYLE = 'https://demotiles.maplibre.org/style.json'

interface IncidentDetailDrawerProps {
  incidentId: number | null
  onOpenChange: (open: boolean) => void
}

export function IncidentDetailDrawer({ incidentId, onOpenChange }: IncidentDetailDrawerProps) {
  const { can } = usePermission()
  const canHandle = can(PERMISSIONS.HandleIncidents)

  const { data: incident, isLoading } = useQuery({
    queryKey: ['incidents', incidentId],
    queryFn: () => incidentsApi.getById(incidentId!),
    enabled: incidentId !== null,
  })

  const [resolveOpen, setResolveOpen] = useState(false)
  const [replaceOpen, setReplaceOpen] = useState(false)

  const mapStyle = MAP_STYLE || FALLBACK_STYLE

  return (
    <>
      <Sheet open={incidentId !== null} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{incident ? `Incident #${incident.incidentId}` : 'Incident detail'}</SheetTitle>
            <SheetDescription>
              {incident && (
                <div className="mt-1 flex items-center gap-2">
                  <StatusChip variant="incidentType" status={incident.incidentType} />
                  <StatusChip variant="severity" status={incident.severity} />
                  {incident.isResolved ? (
                    <span className="text-xs text-green-400">Resolved</span>
                  ) : (
                    <span className="text-xs text-red-400">Open</span>
                  )}
                </div>
              )}
            </SheetDescription>
          </SheetHeader>

          {isLoading ? (
            <div className="mt-4 space-y-2">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : incident ? (
            <div className="mt-4 flex-1 space-y-4">
              {incident.latitude !== null && incident.longitude !== null ? (
                <div className="h-40 w-full overflow-hidden rounded-xl border border-border">
                  <Map
                    initialViewState={{ latitude: incident.latitude, longitude: incident.longitude, zoom: 13 }}
                    style={{ width: '100%', height: '100%' }}
                    mapStyle={mapStyle}
                    attributionControl={false}
                    interactive={false}
                  >
                    <Marker latitude={incident.latitude} longitude={incident.longitude}>
                      <MapPin className="h-7 w-7 -translate-y-3 fill-red-500 text-red-600" />
                    </Marker>
                  </Map>
                </div>
              ) : (
                <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                  No location reported
                </div>
              )}

              {incident.description && (
                <p className="text-sm text-foreground">{incident.description}</p>
              )}

              <div className="space-y-1 rounded-lg border border-border bg-background/50 p-3 text-sm">
                <p>
                  Trip:{' '}
                  <Link to={`/trips/${incident.tripId}`} className="text-primary hover:underline">
                    #{incident.tripId}
                  </Link>
                </p>
                <p>Route: <span className="text-foreground">{incident.routeName}</span></p>
                <p>Bus: <span className="text-foreground">{incident.busPlate}</span></p>
                <p>Driver: <span className="text-foreground">{incident.driverName}</span></p>
                <p>Reported: <span className="text-foreground">{new Date(incident.reportedAt).toLocaleString()}</span></p>
              </div>

              {incident.isResolved ? (
                <div className="space-y-1 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm">
                  <p className="flex items-center gap-1.5 font-medium text-green-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Resolved by {incident.resolvedByName ?? 'unknown'}
                  </p>
                  {incident.resolvedAt && (
                    <p className="text-xs text-muted-foreground">
                      {new Date(incident.resolvedAt).toLocaleString()}
                    </p>
                  )}
                  {incident.resolutionNotes && (
                    <p className="text-foreground">{incident.resolutionNotes}</p>
                  )}
                </div>
              ) : (
                canHandle && (
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" className="flex-1" onClick={() => setReplaceOpen(true)}>
                      Dispatch Backup Bus
                    </Button>
                    <Button className="flex-1" onClick={() => setResolveOpen(true)}>
                      Resolve
                    </Button>
                  </div>
                )
              )}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {incident && (
        <>
          <ResolveModal open={resolveOpen} onOpenChange={setResolveOpen} incidentId={incident.incidentId} />
          <ReplaceBusModal
            open={replaceOpen}
            onOpenChange={setReplaceOpen}
            tripId={incident.tripId}
            presetIncidentId={incident.incidentId}
          />
        </>
      )}
    </>
  )
}
