/**
 * AttendanceTable — employee name + attendance status. Editable inline when
 * the current user has ScheduleTrips permission: status dropdown per row +
 * a single "Save" button that submits all changed rows in one PUT.
 */
import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { GlassCard } from '@/components/shared/GlassCard'
import { StatusChip } from '@/components/shared/StatusChip'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS } from '@/lib/constants'
import { tripsApi } from '@/api/trips.api'
import { AttendanceStatus, ATTENDANCE_STATUS_LABELS } from '@/types/enums'
import type { ApiError } from '@/types/api.types'

interface AttendanceTableProps {
  tripId: number
}

export function AttendanceTable({ tripId }: AttendanceTableProps) {
  const { can } = usePermission()
  const canEdit = can(PERMISSIONS.ScheduleTrips)
  const queryClient = useQueryClient()

  const { data: records, isLoading } = useQuery({
    queryKey: ['trips', tripId, 'attendance'],
    queryFn: () => tripsApi.getAttendance(tripId),
  })

  const [draft, setDraft] = useState<Record<number, AttendanceStatus>>({})

  useEffect(() => {
    if (records) {
      setDraft(Object.fromEntries(records.map((r) => [r.userId, r.status])))
    }
  }, [records])

  const dirty = records?.some((r) => draft[r.userId] !== r.status) ?? false

  const mutation = useMutation({
    mutationFn: () =>
      tripsApi.updateAttendance(tripId, {
        records: Object.entries(draft).map(([userId, status]) => ({ userId: Number(userId), status })),
      }),
    onSuccess() {
      toast.success('Attendance updated')
      queryClient.invalidateQueries({ queryKey: ['trips', tripId, 'attendance'] })
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      toast.error(axiosErr.response?.data?.title ?? 'Failed to update attendance.')
    },
  })

  if (isLoading) {
    return (
      <GlassCard className="space-y-2 p-5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </GlassCard>
    )
  }

  if (!records || records.length === 0) {
    return (
      <GlassCard className="p-5 text-sm text-muted-foreground">No attendance records yet.</GlassCard>
    )
  }

  return (
    <GlassCard className="space-y-3 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Attendance</h2>
        {canEdit && dirty && (
          <Button size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save'}
          </Button>
        )}
      </div>

      <div className="divide-y divide-border">
        {records.map((r) => (
          <div key={r.userId} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="truncate text-foreground">{r.userName}</span>
            {canEdit ? (
              <select
                className="h-8 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                value={draft[r.userId] ?? r.status}
                onChange={(e) => setDraft((d) => ({ ...d, [r.userId]: e.target.value as AttendanceStatus }))}
                disabled={mutation.isPending}
              >
                {Object.entries(ATTENDANCE_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <StatusChip variant="attendance" status={r.status} />
            )}
          </div>
        ))}
      </div>
    </GlassCard>
  )
}
