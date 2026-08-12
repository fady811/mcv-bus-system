/**
 * BroadcastModal — send a push notification to All / a Route / a User.
 *
 * Permission: BroadcastNotify
 * API: POST /notifications/broadcast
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
import { usersApi } from '@/api/users.api'
import type { ApiError, BroadcastRequest, BroadcastResponse } from '@/types/api.types'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
}

type TargetType = 'All' | 'Route' | 'User'

export function BroadcastModal({ open, onOpenChange }: Props) {
  const [title, setTitle]       = useState('')
  const [body, setBody]         = useState('')
  const [targetType, setTargetType] = useState<TargetType>('All')
  const [targetId, setTargetId] = useState<string>('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Route options — for Route target type
  const { data: routes } = useQuery({
    queryKey: ['routes', { page: 1, pageSize: 200 }],
    queryFn: () => routesApi.list({ page: 1, pageSize: 200 }),
    enabled: open && targetType === 'Route',
  })

  // Driver/user options — for User target type
  const { data: users } = useQuery({
    queryKey: ['users', { page: 1, pageSize: 200 }],
    queryFn: () => usersApi.list({ page: 1, pageSize: 200 }),
    enabled: open && targetType === 'User',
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
    setTargetType('All')
    setTargetId('')
    setFieldErrors({})
    onOpenChange(false)
  }

  function handleSubmit() {
    setFieldErrors({})
    const errors: Record<string, string> = {}
    if (!title.trim()) errors.title = 'Title is required'
    if (!body.trim())  errors.body  = 'Message body is required'
    if (targetType !== 'All' && !targetId) errors.targetId = 'Please select a target'
    if (Object.keys(errors).length) { setFieldErrors(errors); return }

    mutation.mutate({
      title: title.trim(),
      body: body.trim(),
      targetType,
      targetId: targetType !== 'All' ? Number(targetId) : undefined,
    })
  }

  const TARGET_TYPES: TargetType[] = ['All', 'Route', 'User']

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
            <div className="flex gap-2">
              {TARGET_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setTargetType(t); setTargetId('') }}
                  className={
                    targetType === t
                      ? 'rounded-md bg-primary/15 px-3 py-1.5 text-xs font-medium text-primary ring-1 ring-primary/30'
                      : 'rounded-md bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
                  }
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Target selector */}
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

          {targetType === 'User' && (
            <div className="space-y-1.5">
              <Label htmlFor="userTarget" className="text-sm font-medium">User</Label>
              <select
                id="userTarget"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Select a user…</option>
                {users?.items.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.fullName} ({u.employeeNumber})
                  </option>
                ))}
              </select>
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
              maxLength={100}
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
