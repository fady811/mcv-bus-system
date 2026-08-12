/**
 * BroadcastModal — send a push notification.
 *
 * Permission: BroadcastNotify
 * API: POST /notifications/broadcast
 *
 * Backend validator (BroadcastRequestValidator.cs) accepts exactly:
 *   TargetType: "AllUsers" | "Route" | "Trip" | "Role"
 *   TargetId:   required when TargetType is "Route", "Trip", or "Role"
 */
import { useState, useRef, useEffect, useCallback } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Send, Megaphone, Search, X, ChevronDown } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { apiClient } from '@/api/client'
import { API } from '@/lib/constants'
import { routesApi } from '@/api/routes.api'
import { tripsApi } from '@/api/trips.api'
import type { ApiError, BroadcastRequest, BroadcastResponse, TripSummary } from '@/types/api.types'
import { TripStatus } from '@/types/enums'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
}

// Matches BroadcastRequestValidator.cs ValidTargetTypes
type TargetType = 'AllUsers' | 'Route' | 'Trip' | 'Role'

const TARGET_OPTIONS: { value: TargetType; label: string; description: string }[] = [
  { value: 'AllUsers', label: 'All Users',  description: 'Every employee and driver' },
  { value: 'Route',    label: 'Route',      description: 'All employees on a route' },
  { value: 'Role',     label: 'Role',       description: 'Target by user role' },
  { value: 'Trip',     label: 'Trip',       description: 'Passengers on a specific trip' },
]

const ROLE_OPTIONS = [
  { value: '1', label: 'Employee' },
  { value: '2', label: 'Driver' },
  { value: '3', label: 'Admin' },
]

const STATUS_LABEL: Partial<Record<TripStatus, string>> = {
  [TripStatus.InProgress]: 'In Progress',
  [TripStatus.Scheduled]:  'Scheduled',
  [TripStatus.Completed]:  'Completed',
}

const needsTarget = (t: TargetType) => t !== 'AllUsers'

// ── Searchable trip picker ────────────────────────────────────────────────

interface TripPickerProps {
  value: TripSummary | null
  onChange: (trip: TripSummary | null) => void
  error?: string
}

function TripPicker({ value, onChange, error }: TripPickerProps) {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropRef  = useRef<HTMLDivElement>(null)

  // Debounce the search input by 300 ms
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(id)
  }, [search])

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (
        dropRef.current && !dropRef.current.contains(e.target as Node) &&
        inputRef.current && !inputRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const { data, isFetching } = useQuery({
    queryKey: ['trips', 'broadcast-search', debouncedSearch],
    queryFn: () =>
      tripsApi.list({
        page: 1,
        pageSize: 8,
        // search by route name or driver name — whatever the API supports
        ...(debouncedSearch ? { routeId: undefined } : {}),
      }).then((res) => res),
    enabled: open,
    staleTime: 10_000,
  })

  // When the user types, also filter on the client side by the search text
  // (the trips API filters by date/route/status, not free text — so we fetch
  // the first 8 active+scheduled trips and filter client-side)
  const trips = (data?.items ?? []).filter((t) => {
    if (!debouncedSearch) return true
    const q = debouncedSearch.toLowerCase()
    return (
      t.routeName.toLowerCase().includes(q) ||
      t.driverName.toLowerCase().includes(q) ||
      t.busPlate.toLowerCase().includes(q) ||
      String(t.tripId).includes(q)
    )
  })

  function handleSelect(trip: TripSummary) {
    onChange(trip)
    setSearch('')
    setOpen(false)
  }

  function handleClear() {
    onChange(null)
    setSearch('')
    setOpen(false)
  }

  // Trigger open when input is focused and no value is selected
  function handleFocus() {
    if (!value) setOpen(true)
  }

  return (
    <div className="relative">
      {/* Show selected trip as a chip */}
      {value ? (
        <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2">
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              #{value.tripId} — {value.routeName}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {value.driverName} · {value.busPlate} ·{' '}
              {format(new Date(value.tripDate), 'dd MMM yyyy')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
            aria-label="Clear selection"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setOpen(true) }}
            onFocus={handleFocus}
            placeholder="Search by route, driver or plate…"
            className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <ChevronDown className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        </div>
      )}

      {/* Dropdown */}
      {open && !value && (
        <div
          ref={dropRef}
          className="absolute z-50 mt-1 w-full rounded-md border border-border bg-card shadow-lg"
        >
          {isFetching && !data ? (
            <div className="space-y-2 p-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full rounded-md" />)}
            </div>
          ) : trips.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              {debouncedSearch ? 'No trips match your search' : 'No trips found'}
            </p>
          ) : (
            <ul className="max-h-52 overflow-y-auto py-1">
              {trips.map((trip) => (
                <li key={trip.tripId}>
                  <button
                    type="button"
                    onClick={() => handleSelect(trip)}
                    className="flex w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-accent"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-muted-foreground">
                          #{trip.tripId}
                        </span>
                        <span className="truncate text-sm font-medium text-foreground">
                          {trip.routeName}
                        </span>
                        <TripStatusBadge status={trip.status} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {trip.driverName} · {trip.busPlate} ·{' '}
                        {format(new Date(trip.tripDate), 'dd MMM yyyy')}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  )
}

function TripStatusBadge({ status }: { status: TripStatus }) {
  const colour =
    status === TripStatus.InProgress ? 'bg-blue-500/10 text-blue-500' :
    status === TripStatus.Scheduled  ? 'bg-muted text-muted-foreground' :
    status === TripStatus.Stale      ? 'bg-amber-500/10 text-amber-500' :
    'bg-muted text-muted-foreground'
  const label = STATUS_LABEL[status] ?? 'Unknown'
  return (
    <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium', colour)}>
      {label}
    </span>
  )
}

// ── Main modal ────────────────────────────────────────────────────────────

export function BroadcastModal({ open, onOpenChange }: Props) {
  const [title, setTitle]           = useState('')
  const [body, setBody]             = useState('')
  const [targetType, setTargetType] = useState<TargetType>('AllUsers')
  // For Route/Role: string id. For Trip: full object (for display).
  const [targetId, setTargetId]     = useState<string>('')
  const [selectedTrip, setSelectedTrip] = useState<TripSummary | null>(null)
  const [fieldErrors, setFieldErrors]   = useState<Record<string, string>>({})

  // Routes — only fetched when Route target is selected
  const { data: routes } = useQuery({
    queryKey: ['routes', { page: 1, pageSize: 200 }],
    queryFn: () => routesApi.list({ page: 1, pageSize: 200 }),
    enabled: open && targetType === 'Route',
  })

  const mutation = useMutation({
    mutationFn: (req: BroadcastRequest) =>
      apiClient.post<BroadcastResponse>(API.NOTIFICATIONS_BROADCAST, req).then((r) => r.data),
    onSuccess: (data) => {
      toast.success(`Broadcast sent to ${data.recipientCount} users`)
      handleClose()
    },
    onError: (err: AxiosError<ApiError>) => {
      const status = err.response?.status
      const apiErr = err.response?.data

      if (status === 429) {
        toast.error('Broadcast limit reached (10 per hour). Try again later.')
        return
      }
      if (status === 422 && apiErr?.errors) {
        const errs: Record<string, string> = {}
        Object.entries(apiErr.errors).forEach(([k, msgs]) => {
          errs[k.toLowerCase()] = msgs[0]
        })
        setFieldErrors(errs)
        return
      }
      toast.error(apiErr?.title ?? 'Failed to send broadcast')
    },
  })

  function handleClose() {
    setTitle('')
    setBody('')
    setTargetType('AllUsers')
    setTargetId('')
    setSelectedTrip(null)
    setFieldErrors({})
    onOpenChange(false)
  }

  const handleTargetTypeChange = useCallback((t: TargetType) => {
    setTargetType(t)
    setTargetId('')
    setSelectedTrip(null)
    setFieldErrors({})
  }, [])

  function handleSubmit() {
    setFieldErrors({})
    const errors: Record<string, string> = {}
    if (!title.trim()) errors.title = 'Title is required'
    if (!body.trim())  errors.body  = 'Message body is required'

    let resolvedTargetId: number | undefined
    if (targetType === 'Trip') {
      if (!selectedTrip) { errors.targetid = 'Please select a trip'; }
      else resolvedTargetId = selectedTrip.tripId
    } else if (needsTarget(targetType)) {
      if (!targetId) { errors.targetid = 'Please select a target' }
      else resolvedTargetId = Number(targetId)
    }

    if (Object.keys(errors).length) { setFieldErrors(errors); return }

    mutation.mutate({
      title: title.trim(),
      body:  body.trim(),
      targetType,
      targetId: resolvedTargetId,
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md border-border bg-card">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-primary" />
            Send Broadcast Notification
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Target type grid */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Send to</Label>
            <div className="grid grid-cols-2 gap-2">
              {TARGET_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleTargetTypeChange(opt.value)}
                  className={cn(
                    'rounded-md px-3 py-2 text-left transition-colors',
                    targetType === opt.value
                      ? 'bg-primary/15 ring-1 ring-primary/30'
                      : 'bg-muted hover:bg-accent',
                  )}
                >
                  <p className={cn(
                    'text-xs font-medium',
                    targetType === opt.value ? 'text-primary' : 'text-foreground',
                  )}>
                    {opt.label}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{opt.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Route picker */}
          {targetType === 'Route' && (
            <div className="space-y-1.5">
              <Label htmlFor="routeTarget" className="text-sm font-medium">Route</Label>
              <select
                id="routeTarget"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Select a route…</option>
                {routes?.items.map((r) => (
                  <option key={r.routeId} value={r.routeId}>{r.routeName}</option>
                ))}
              </select>
              {fieldErrors.targetid && (
                <p className="text-xs text-destructive">{fieldErrors.targetid}</p>
              )}
            </div>
          )}

          {/* Role picker */}
          {targetType === 'Role' && (
            <div className="space-y-1.5">
              <Label htmlFor="roleTarget" className="text-sm font-medium">Role</Label>
              <select
                id="roleTarget"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Select a role…</option>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
              {fieldErrors.targetid && (
                <p className="text-xs text-destructive">{fieldErrors.targetid}</p>
              )}
            </div>
          )}

          {/* Trip searchable picker */}
          {targetType === 'Trip' && (
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Trip</Label>
              <TripPicker
                value={selectedTrip}
                onChange={setSelectedTrip}
                error={fieldErrors.targetid}
              />
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="broadcastTitle" className="text-sm font-medium">Title</Label>
            <Input
              id="broadcastTitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Route change notice"
              maxLength={150}
            />
            {fieldErrors.title && (
              <p className="text-xs text-destructive">{fieldErrors.title}</p>
            )}
          </div>

          {/* Body */}
          <div className="space-y-1.5">
            <Label htmlFor="broadcastBody" className="text-sm font-medium">Message</Label>
            <Textarea
              id="broadcastBody"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message…"
              rows={3}
              maxLength={500}
            />
            {fieldErrors.body && (
              <p className="text-xs text-destructive">{fieldErrors.body}</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={mutation.isPending} className="gap-2">
            {mutation.isPending ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Send Broadcast
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
