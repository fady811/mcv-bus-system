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
import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Send, Megaphone } from 'lucide-react'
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
import { apiClient } from '@/api/client'
import { API } from '@/lib/constants'
import { routesApi } from '@/api/routes.api'
import type { ApiError, BroadcastRequest, BroadcastResponse } from '@/types/api.types'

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

const needsTarget = (t: TargetType) => t !== 'AllUsers'

export function BroadcastModal({ open, onOpenChange }: Props) {
  const [title, setTitle]           = useState('')
  const [body, setBody]             = useState('')
  const [targetType, setTargetType] = useState<TargetType>('AllUsers')
  const [targetId, setTargetId]     = useState<string>('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Routes — only fetched when Route target is selected
  const { data: routes } = useQuery({
    queryKey: ['routes', { page: 1, pageSize: 200 }],
    queryFn: () => routesApi.list({ page: 1, pageSize: 200 }),
    enabled: open && targetType === 'Route',
  })

  // Users — only fetched when Trip target is selected (pick from active trips)
  // For Trip we need a trip id; simplest UX is a free numeric input since
  // we don't have a trips dropdown here — matches what the API actually uses.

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
      // Show field-level errors from the 422 body under the relevant field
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
    setFieldErrors({})
    onOpenChange(false)
  }

  function handleSubmit() {
    setFieldErrors({})
    const errors: Record<string, string> = {}
    if (!title.trim()) errors.title = 'Title is required'
    if (!body.trim())  errors.body  = 'Message body is required'
    if (needsTarget(targetType) && !targetId) errors.targetid = 'Please select a target'
    if (Object.keys(errors).length) { setFieldErrors(errors); return }

    mutation.mutate({
      title: title.trim(),
      body:  body.trim(),
      targetType,
      targetId: needsTarget(targetType) ? Number(targetId) : undefined,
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
          {/* Target type */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Send to</Label>
            <div className="grid grid-cols-2 gap-2">
              {TARGET_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => { setTargetType(opt.value); setTargetId('') }}
                  className={
                    targetType === opt.value
                      ? 'rounded-md bg-primary/15 px-3 py-2 text-left ring-1 ring-primary/30'
                      : 'rounded-md bg-muted px-3 py-2 text-left hover:bg-accent'
                  }
                >
                  <p className={`text-xs font-medium ${targetType === opt.value ? 'text-primary' : 'text-foreground'}`}>
                    {opt.label}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{opt.description}</p>
                </button>
              ))}
            </div>
            {fieldErrors.targettype && (
              <p className="text-xs text-destructive">{fieldErrors.targettype}</p>
            )}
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

          {/* Trip ID — free input since we don't have a trips dropdown here */}
          {targetType === 'Trip' && (
            <div className="space-y-1.5">
              <Label htmlFor="tripTarget" className="text-sm font-medium">Trip ID</Label>
              <Input
                id="tripTarget"
                type="number"
                min={1}
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder="Enter trip ID…"
              />
              {fieldErrors.targetid && (
                <p className="text-xs text-destructive">{fieldErrors.targetid}</p>
              )}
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
