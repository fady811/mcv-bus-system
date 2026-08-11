/** Phase 4 — Trip scheduling, list, bulk schedule */
import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Plus, CalendarClock, Pencil, XCircle, Square, Eye } from 'lucide-react'
import { PagedTable, type TableColumn } from '@/components/shared/PagedTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusChip } from '@/components/shared/StatusChip'
import { StaleTripsPanel } from '@/features/trips/StaleTripsPanel'
import { TripScheduleModal } from '@/features/trips/TripScheduleModal'
import { BulkScheduleModal } from '@/features/trips/BulkScheduleModal'
import { EditTripModal } from '@/features/trips/EditTripModal'
import { ForceEndModal } from '@/features/trips/ForceEndModal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { usePagination } from '@/hooks/usePagination'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS } from '@/lib/constants'
import { tripsApi } from '@/api/trips.api'
import { routesApi } from '@/api/routes.api'
import { busesApi } from '@/api/buses.api'
import { usersApi } from '@/api/users.api'
import { TripStatus, TRIP_STATUS_LABELS } from '@/types/enums'
import type { ApiError, TripDetail, TripSummary } from '@/types/api.types'

const STATUS_PILLS: Array<{ value: TripStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: TripStatus.Scheduled, label: TRIP_STATUS_LABELS[TripStatus.Scheduled] },
  { value: TripStatus.InProgress, label: TRIP_STATUS_LABELS[TripStatus.InProgress] },
  { value: TripStatus.Completed, label: TRIP_STATUS_LABELS[TripStatus.Completed] },
  { value: TripStatus.Cancelled, label: TRIP_STATUS_LABELS[TripStatus.Cancelled] },
  { value: TripStatus.Stale, label: TRIP_STATUS_LABELS[TripStatus.Stale] },
]

const SELECT_CLASS =
  'h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring'

export default function TripsListPage() {
  const { can } = usePermission()
  const canSchedule = can(PERMISSIONS.ScheduleTrips)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { page, pageSize, setPage } = usePagination()

  const [date, setDate] = useState('')
  const [routeId, setRouteId] = useState<number | ''>('')
  const [driverId, setDriverId] = useState<number | ''>('')
  const [busId, setBusId] = useState<number | ''>('')
  const [status, setStatus] = useState<TripStatus | ''>('')

  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [editingTrip, setEditingTrip] = useState<TripDetail | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [forceEndTarget, setForceEndTarget] = useState<{ id: number; label: string } | null>(null)
  const [cancelTarget, setCancelTarget] = useState<{ trip: TripSummary; rowVersion: string } | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['trips', { date, routeId, driverId, busId, status, page, pageSize }],
    queryFn: () =>
      tripsApi.list({
        date: date || undefined,
        routeId: routeId || undefined,
        driverId: driverId || undefined,
        busId: busId || undefined,
        status: status || undefined,
        page,
        pageSize,
      }),
  })

  const { data: routeOptions } = useQuery({
    queryKey: ['routes', 'all'],
    queryFn: () => routesApi.list({ pageSize: 200, isActive: true }),
  })
  const { data: driverOptions } = useQuery({
    queryKey: ['users', { role: 'Driver', isActive: true }],
    queryFn: () => usersApi.list({ role: 'Driver', isActive: true, pageSize: 200 }),
  })
  const { data: busOptions } = useQuery({
    queryKey: ['buses', 'all'],
    queryFn: () => busesApi.list({ pageSize: 200 }),
  })

  const cancelMutation = useMutation({
    mutationFn: ({ trip, rowVersion }: { trip: TripSummary; rowVersion: string }) =>
      tripsApi.cancel(trip.tripId, rowVersion),
    onSuccess() {
      toast.success('Trip cancelled')
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      setCancelTarget(null)
      setCancelError(null)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        setCancelError(
          axiosErr.response.data?.title ??
            'This trip has already started or been completed and cannot be cancelled.',
        )
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to cancel trip.')
      setCancelTarget(null)
    },
  })

  async function openEdit(row: TripSummary) {
    const detail = await tripsApi.getById(row.tripId)
    setEditingTrip(detail)
    setEditOpen(true)
  }

  async function openCancelConfirm(row: TripSummary) {
    const detail = await tripsApi.getById(row.tripId)
    setCancelTarget({ trip: row, rowVersion: detail.rowVersion })
    setCancelError(null)
  }

  const columns = useMemo<TableColumn<TripSummary>[]>(
    () => [
      { key: 'tripDate', header: 'Date', sortable: true },
      { key: 'routeName', header: 'Route' },
      { key: 'driverName', header: 'Driver' },
      { key: 'busPlate', header: 'Bus' },
      {
        key: 'scheduledStart',
        header: 'Scheduled Start',
        render: (row) => new Date(row.scheduledStart).toLocaleString(),
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => <StatusChip variant="trip" status={row.status} />,
      },
      {
        key: 'actions',
        header: 'Actions',
        render: (row) => (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => navigate(`/trips/${row.tripId}`)}
              aria-label="View trip"
            >
              <Eye className="h-4 w-4" />
            </Button>
            {(row.status === TripStatus.InProgress || row.status === TripStatus.Stale) && canSchedule && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setForceEndTarget({ id: row.tripId, label: `${row.routeName} — ${row.driverName}` })}
                aria-label="Force end trip"
              >
                <Square className="h-4 w-4" />
              </Button>
            )}
            {row.status === TripStatus.Scheduled && canSchedule && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => openEdit(row)}
                  aria-label="Edit trip"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  onClick={() => openCancelConfirm(row)}
                  aria-label="Cancel trip"
                >
                  <XCircle className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        ),
      },
    ],
    [canSchedule, navigate],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Trips</h1>
          <p className="mt-1 text-sm text-muted-foreground">Schedule and manage bus trips.</p>
        </div>
        {canSchedule && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setBulkOpen(true)}>
              <CalendarClock className="mr-1.5 h-4 w-4" />
              Bulk Schedule
            </Button>
            <Button onClick={() => setScheduleOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Schedule Trip
            </Button>
          </div>
        )}
      </div>

      <StaleTripsPanel onForceEnd={(tripId, label) => setForceEndTarget({ id: tripId, label })} />

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value)
            setPage(1)
          }}
          className="h-10 w-auto"
        />
        <select
          className={SELECT_CLASS}
          value={routeId}
          onChange={(e) => {
            setRouteId(e.target.value ? Number(e.target.value) : '')
            setPage(1)
          }}
        >
          <option value="">All routes</option>
          {routeOptions?.items.map((r) => (
            <option key={r.routeId} value={r.routeId}>
              {r.routeName}
            </option>
          ))}
        </select>
        <select
          className={SELECT_CLASS}
          value={driverId}
          onChange={(e) => {
            setDriverId(e.target.value ? Number(e.target.value) : '')
            setPage(1)
          }}
        >
          <option value="">All drivers</option>
          {driverOptions?.items.map((d) => (
            <option key={d.userId} value={d.userId}>
              {d.fullName}
            </option>
          ))}
        </select>
        <select
          className={SELECT_CLASS}
          value={busId}
          onChange={(e) => {
            setBusId(e.target.value ? Number(e.target.value) : '')
            setPage(1)
          }}
        >
          <option value="">All buses</option>
          {busOptions?.items.map((b) => (
            <option key={b.busId} value={b.busId}>
              {b.plateNumber}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_PILLS.map((pill) => (
            <button
              key={pill.label}
              type="button"
              onClick={() => {
                setStatus(pill.value)
                setPage(1)
              }}
              className={
                status === pill.value
                  ? 'rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground'
                  : 'rounded-full border border-input px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
              }
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      <PagedTable
        data={data?.items ?? []}
        columns={columns}
        totalCount={data?.totalCount ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={isLoading}
        getRowId={(row) => row.tripId}
        emptyMessage="No trips found."
      />

      {canSchedule && (
        <>
          <TripScheduleModal open={scheduleOpen} onOpenChange={setScheduleOpen} />
          <BulkScheduleModal open={bulkOpen} onOpenChange={setBulkOpen} />
          <EditTripModal open={editOpen} onOpenChange={setEditOpen} trip={editingTrip} />
          <ForceEndModal
            open={!!forceEndTarget}
            onOpenChange={(v) => !v && setForceEndTarget(null)}
            tripId={forceEndTarget?.id ?? null}
            tripLabel={forceEndTarget?.label}
          />
        </>
      )}

      <ConfirmDialog
        open={!!cancelTarget}
        onOpenChange={(v) => !v && setCancelTarget(null)}
        title="Cancel trip?"
        description={
          cancelError ??
          `Cancel the trip on "${cancelTarget?.trip.routeName}" scheduled for ${
            cancelTarget ? new Date(cancelTarget.trip.scheduledStart).toLocaleString() : ''
          }?`
        }
        variant="destructive"
        confirmLabel="Cancel Trip"
        isLoading={cancelMutation.isPending}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget)}
      />
    </div>
  )
}
