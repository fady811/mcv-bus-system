/** Phase 3A — Stops CRUD */
import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Plus, Pencil, Trash2, Search } from 'lucide-react'
import { PagedTable, type TableColumn } from '@/components/shared/PagedTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StopFormModal } from '@/features/network/StopFormModal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { usePagination } from '@/hooks/usePagination'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS } from '@/lib/constants'
import { stopsApi } from '@/api/stops.api'
import type { ApiError, StopDto } from '@/types/api.types'

export default function StopsPage() {
  const { can } = usePermission()
  const canManage = can(PERMISSIONS.ManageRoutes)
  const queryClient = useQueryClient()
  const { page, pageSize, setPage } = usePagination()

  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingStop, setEditingStop] = useState<StopDto | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<StopDto | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['stops', { search, page, pageSize }],
    queryFn: () => stopsApi.list({ search: search || undefined, page, pageSize }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => stopsApi.remove(id),
    onSuccess() {
      toast.success('Stop deleted')
      queryClient.invalidateQueries({ queryKey: ['stops'] })
      setDeleteTarget(null)
      setDeleteError(null)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        setDeleteError(
          axiosErr.response.data?.title ??
            'This stop is used by an active route and cannot be deleted.',
        )
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to delete stop.')
      setDeleteTarget(null)
    },
  })

  const columns = useMemo<TableColumn<StopDto>[]>(
    () => [
      { key: 'stopName', header: 'Name', sortable: true },
      {
        key: 'latitude',
        header: 'Latitude',
        render: (row) => row.latitude.toFixed(4),
      },
      {
        key: 'longitude',
        header: 'Longitude',
        render: (row) => row.longitude.toFixed(4),
      },
      {
        key: 'geofenceRadius',
        header: 'Geofence Radius',
        render: (row) => `${row.geofenceRadius} m`,
      },
      ...(canManage
        ? [
            {
              key: 'actions',
              header: 'Actions',
              render: (row: StopDto) => (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      setEditingStop(row)
                      setFormOpen(true)
                    }}
                    aria-label={`Edit ${row.stopName}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => {
                      setDeleteTarget(row)
                      setDeleteError(null)
                    }}
                    aria-label={`Delete ${row.stopName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ),
            } satisfies TableColumn<StopDto>,
          ]
        : []),
    ],
    [canManage],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Stops</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage bus stops and their geofence radius.
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditingStop(null)
              setFormOpen(true)
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Stop
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search stop name…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="pl-9"
        />
      </div>

      <PagedTable
        data={data?.items ?? []}
        columns={columns}
        totalCount={data?.totalCount ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={isLoading}
        getRowId={(row) => row.stopId}
        emptyMessage="No stops found."
      />

      {canManage && (
        <StopFormModal open={formOpen} onOpenChange={setFormOpen} stop={editingStop} />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete stop?"
        description={
          deleteError ??
          `Delete "${deleteTarget?.stopName}"? This cannot be undone.`
        }
        variant="destructive"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.stopId)}
      />
    </div>
  )
}
