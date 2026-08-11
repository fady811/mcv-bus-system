/** Phase 3A — Buses CRUD */
import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Plus, Pencil, Trash2, Search, RefreshCw } from 'lucide-react'
import { PagedTable, type TableColumn } from '@/components/shared/PagedTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusChip } from '@/components/shared/StatusChip'
import { BusFormModal } from '@/features/network/BusFormModal'
import { StatusChangeModal } from '@/features/network/StatusChangeModal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { usePagination } from '@/hooks/usePagination'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS } from '@/lib/constants'
import { busesApi } from '@/api/buses.api'
import { BusStatus, BUS_STATUS_LABELS } from '@/types/enums'
import type { ApiError, BusDto } from '@/types/api.types'

export default function BusesPage() {
  const { can } = usePermission()
  const canManage = can(PERMISSIONS.ManageBuses)
  const queryClient = useQueryClient()
  const { page, pageSize, setPage } = usePagination()

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'' | BusStatus>('')
  const [backupOnly, setBackupOnly] = useState<'' | 'true' | 'false'>('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingBus, setEditingBus] = useState<BusDto | null>(null)
  const [statusBus, setStatusBus] = useState<BusDto | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<BusDto | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['buses', { search, status, backupOnly, page, pageSize }],
    queryFn: () =>
      busesApi.list({
        search: search || undefined,
        status: status === '' ? undefined : status,
        isBackup: backupOnly ? backupOnly === 'true' : undefined,
        page,
        pageSize,
      }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => busesApi.remove(id),
    onSuccess() {
      toast.success('Bus removed from fleet')
      queryClient.invalidateQueries({ queryKey: ['buses'] })
      setDeleteTarget(null)
      setDeleteError(null)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        setDeleteError(
          axiosErr.response.data?.title ??
            'This bus is currently on an active trip and cannot be deleted.',
        )
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to delete bus.')
      setDeleteTarget(null)
    },
  })

  const columns = useMemo<TableColumn<BusDto>[]>(
    () => [
      { key: 'plateNumber', header: 'Plate Number', sortable: true },
      { key: 'capacity', header: 'Capacity' },
      {
        key: 'isBackup',
        header: 'Backup',
        render: (row) => (
          <Badge variant={row.isBackup ? 'default' : 'outline'}>
            {row.isBackup ? 'Yes' : 'No'}
          </Badge>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => <StatusChip variant="bus" status={row.status} />,
      },
      {
        key: 'createdAt',
        header: 'Created At',
        render: (row) => new Date(row.createdAt).toLocaleDateString(),
      },
      ...(canManage
        ? [
            {
              key: 'actions',
              header: 'Actions',
              render: (row: BusDto) => (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setStatusBus(row)}
                    aria-label={`Change status of ${row.plateNumber}`}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      setEditingBus(row)
                      setFormOpen(true)
                    }}
                    aria-label={`Edit ${row.plateNumber}`}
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
                    aria-label={`Delete ${row.plateNumber}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ),
            } satisfies TableColumn<BusDto>,
          ]
        : []),
    ],
    [canManage],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Buses</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage the bus fleet and their status.</p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditingBus(null)
              setFormOpen(true)
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Bus
          </Button>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search plate number…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="pl-9"
          />
        </div>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value === '' ? '' : (e.target.value as BusStatus))
            setPage(1)
          }}
        >
          <option value="">All statuses</option>
          {Object.entries(BUS_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          value={backupOnly}
          onChange={(e) => {
            setBackupOnly(e.target.value as typeof backupOnly)
            setPage(1)
          }}
        >
          <option value="">Backup + regular</option>
          <option value="true">Backup only</option>
          <option value="false">Regular only</option>
        </select>
      </div>

      <PagedTable
        data={data?.items ?? []}
        columns={columns}
        totalCount={data?.totalCount ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={isLoading}
        getRowId={(row) => row.busId}
        emptyMessage="No buses found."
      />

      {canManage && (
        <>
          <BusFormModal open={formOpen} onOpenChange={setFormOpen} bus={editingBus} />
          <StatusChangeModal
            open={!!statusBus}
            onOpenChange={(v) => !v && setStatusBus(null)}
            bus={statusBus}
          />
        </>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete bus?"
        description={
          deleteError ?? `Remove "${deleteTarget?.plateNumber}" from the fleet? This cannot be undone.`
        }
        variant="destructive"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.busId)}
      />
    </div>
  )
}
