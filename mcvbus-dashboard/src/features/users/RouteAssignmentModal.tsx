/**
 * RouteAssignmentModal — assign routes (+ pickup stop per route) to an
 * employee. The write shape needs {routeId, stopId} pairs, not a bare route
 * ID list (see UpdateUserRoutesRequest.cs) — each assignment picks both a
 * route and which of that route's stops is this employee's pickup point,
 * validated client-side against the route's real stop list before it's
 * addable.
 */
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Plus, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { usersApi } from '@/api/users.api'
import { routesApi } from '@/api/routes.api'
import type { ApiError, UserSummary, RouteDetail } from '@/types/api.types'

interface RouteAssignmentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: UserSummary | null
}

const SELECT_CLASS =
  'h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50'

export function RouteAssignmentModal({ open, onOpenChange, user }: RouteAssignmentModalProps) {
  const queryClient = useQueryClient()
  const [assignments, setAssignments] = useState<Array<{ routeId: number; stopId: number }>>([])
  const [addRouteId, setAddRouteId] = useState('')
  const [addStopId, setAddStopId] = useState('')

  const { data: routeOptions } = useQuery({
    queryKey: ['routes', 'all'],
    queryFn: () => routesApi.list({ pageSize: 200, isActive: true }),
    enabled: open,
  })

  const { data: current } = useQuery({
    queryKey: ['users', user?.userId, 'routes'],
    queryFn: () => usersApi.getRoutes(user!.userId),
    enabled: open && user !== null,
  })

  const { data: selectedRouteDetail } = useQuery({
    queryKey: ['routes', addRouteId],
    queryFn: () => routesApi.getById(Number(addRouteId)),
    enabled: addRouteId !== '',
  })

  useEffect(() => {
    if (current) setAssignments(current.map((c) => ({ routeId: c.routeId, stopId: c.stopId })))
  }, [current])

  useEffect(() => {
    if (open) {
      setAddRouteId('')
      setAddStopId('')
    }
  }, [open])

  const mutation = useMutation({
    mutationFn: () => usersApi.updateRoutes(user!.userId, { assignments }),
    onSuccess() {
      toast.success('Routes updated')
      queryClient.invalidateQueries({ queryKey: ['users', user?.userId, 'routes'] })
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      toast.error(axiosErr.response?.data?.title ?? 'Failed to update routes.')
    },
  })

  function routeName(routeId: number) {
    return routeOptions?.items.find((r) => r.routeId === routeId)?.routeName ?? `Route #${routeId}`
  }

  function stopName(routeDetail: RouteDetail | undefined, stopId: number) {
    return routeDetail?.stops.find((s) => s.stopId === stopId)?.stopName ?? `Stop #${stopId}`
  }

  function addAssignment() {
    if (!addRouteId || !addStopId) return
    const routeId = Number(addRouteId)
    const stopId = Number(addStopId)
    if (assignments.some((a) => a.routeId === routeId)) {
      toast.error('This route is already assigned — remove it first to change the stop.')
      return
    }
    setAssignments([...assignments, { routeId, stopId }])
    setAddRouteId('')
    setAddStopId('')
  }

  function removeAssignment(routeId: number) {
    setAssignments(assignments.filter((a) => a.routeId !== routeId))
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Route Assignments — {user?.fullName}</DialogTitle>
          <DialogDescription>Assign routes and this employee's pickup stop on each.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {assignments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
              No routes assigned yet.
            </p>
          ) : (
            assignments.map((a) => (
              <div key={a.routeId} className="flex items-center gap-2 rounded-lg border border-border bg-background/50 px-3 py-2 text-sm">
                <span className="flex-1 truncate text-foreground">{routeName(a.routeId)}</span>
                <span className="text-xs text-muted-foreground">stop #{a.stopId}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => removeAssignment(a.routeId)}
                  aria-label={`Remove ${routeName(a.routeId)}`}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="space-y-1.5 border-t border-border pt-3">
          <Label>Add a route</Label>
          <div className="flex gap-2">
            <select
              className={SELECT_CLASS}
              value={addRouteId}
              onChange={(e) => {
                setAddRouteId(e.target.value)
                setAddStopId('')
              }}
            >
              <option value="">Select route…</option>
              {routeOptions?.items
                .filter((r) => !assignments.some((a) => a.routeId === r.routeId))
                .map((r) => (
                  <option key={r.routeId} value={r.routeId}>
                    {r.routeName}
                  </option>
                ))}
            </select>
            <select
              className={SELECT_CLASS}
              value={addStopId}
              onChange={(e) => setAddStopId(e.target.value)}
              disabled={!addRouteId}
            >
              <option value="">Pickup stop…</option>
              {selectedRouteDetail?.stops.map((s) => (
                <option key={s.stopId} value={s.stopId}>
                  {stopName(selectedRouteDetail, s.stopId)}
                </option>
              ))}
            </select>
            <Button type="button" variant="outline" onClick={addAssignment} disabled={!addRouteId || !addStopId}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? 'Saving…' : 'Save Routes'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
