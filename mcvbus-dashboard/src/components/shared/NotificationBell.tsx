/**
 * Notification bell — TopBar dropdown.
 *
 * - Shows latest 10 notifications with unread badge.
 * - Clicking a notification marks it read + deep-links to the related entity.
 * - Polls GET /notifications/unread-count every 60 s as a fallback for any
 *   missed SignalR NotificationReceived events.
 * - "Mark all read" clears badge and invalidates the list.
 */
import { useQuery, useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { apiClient } from '@/api/client'
import { API } from '@/lib/constants'
import { queryClient } from '@/lib/queryClient'
import { useUiStore } from '@/store/ui.store'
import type { NotificationItem, UnreadCountResponse } from '@/types/api.types'
import { cn } from '@/lib/utils'

// ── Deep-link resolver ────────────────────────────────────────────────────

function resolveDeepLink(
  entityType: NotificationItem['relatedEntityType'],
  entityId: number | null,
): string | null {
  if (!entityType || !entityId) return null
  switch (entityType) {
    case 'Trip':     return `/trips/${entityId}`
    case 'Incident': return `/incidents`   // detail drawer opened by query param not yet wired
    case 'Request':  return `/requests`
    default:         return null
  }
}

// ── Component ─────────────────────────────────────────────────────────────

export function NotificationBell() {
  const navigate = useNavigate()
  const unreadCount = useUiStore((s) => s.unreadNotificationsCount)
  const setUnreadCount = useUiStore((s) => s.setUnreadNotificationsCount)

  // Latest 10 notifications
  const { data, isLoading } = useQuery({
    queryKey: ['notifications', { page: 1, pageSize: 10 }],
    queryFn: () =>
      apiClient
        .get<NotificationItem[]>(API.NOTIFICATIONS, {
          params: { page: 1, pageSize: 10 },
        })
        .then((r) => r.data),
  })

  // Fallback poll every 60 s — catches any count drift when SignalR is offline
  useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () =>
      apiClient
        .get<UnreadCountResponse>(API.NOTIFICATIONS_UNREAD_COUNT)
        .then((r) => r.data),
    refetchInterval: 60_000,
    // Keep the Zustand badge in sync with the server value
    select: (res) => {
      setUnreadCount(res.count)
      return res
    },
  })

  const markAllRead = useMutation({
    mutationFn: () => apiClient.post(API.NOTIFICATIONS_READ_ALL).then((r) => r.data),
    onSuccess: () => {
      setUnreadCount(0)
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })

  const markOneRead = useMutation({
    mutationFn: (id: number) =>
      apiClient.post(API.NOTIFICATION_READ(id)).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] })
    },
  })

  function handleClick(n: NotificationItem) {
    if (!n.isRead) markOneRead.mutate(n.notificationId)
    const href = resolveDeepLink(n.relatedEntityType, n.relatedEntityId)
    if (href) navigate(href)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 border-border bg-card" sideOffset={8}>
        <DropdownMenuLabel className="flex items-center justify-between py-3">
          <span className="font-semibold">Notifications</span>
          {unreadCount > 0 && (
            <button
              className="text-xs text-primary hover:underline disabled:opacity-50"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
            >
              Mark all read
            </button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-border" />

        <ScrollArea className="max-h-80">
          {isLoading ? (
            <div className="space-y-1 p-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex gap-3 rounded-md p-2">
                  <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-full rounded" />
                    <Skeleton className="h-3 w-2/3 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : !data?.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No notifications</p>
          ) : (
            data.map((n) => {
              const hasLink = Boolean(resolveDeepLink(n.relatedEntityType, n.relatedEntityId))
              return (
                <DropdownMenuItem
                  key={n.notificationId}
                  className={cn(
                    'flex flex-col items-start gap-0.5 rounded-md px-3 py-2.5',
                    hasLink ? 'cursor-pointer' : 'cursor-default',
                    !n.isRead && 'bg-primary/5',
                  )}
                  onClick={() => handleClick(n)}
                >
                  <div className="flex w-full items-start gap-2">
                    {!n.isRead && (
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    )}
                    <p className={cn('flex-1 text-xs leading-snug', !n.isRead && 'font-medium')}>
                      {n.title}
                    </p>
                    {hasLink && (
                      <span className="shrink-0 text-[10px] text-primary">→</span>
                    )}
                  </div>
                  <p className="pl-3.5 text-[11px] text-muted-foreground line-clamp-2">{n.body}</p>
                  <p className="pl-3.5 text-[10px] text-muted-foreground/60">
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </p>
                </DropdownMenuItem>
              )
            })
          )}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
