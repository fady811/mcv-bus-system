/** Phase 3A — Routes CRUD */
import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Plus, Pencil, Trash2, Search, Eye } from 'lucide-react'
import { PagedTable, type TableColumn } from '@/components/shared/PagedTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { RouteFormModal } from '@/features/network/RouteFormModal'
import { RouteDetailDrawer } from '@/features/network/RouteDetailDrawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { usePagination } from '@/hooks/usePagination'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS } from '@/lib/constants'
import { routesApi } from '@/api/routes.api'
import type { ApiError, RouteDetail, RouteSummary } from '@/types/api.types'

export default function RoutesPage() {
  const { can } = usePermission()
  const canManage = can(PERMISSIONS.ManageRoutes)
  const queryClient = useQueryClient()
  const { page, pageSize, setPage } = usePagination()

  const [search, setSearch] = useState('')
  const [direction, setDirection] = useState<'' | '1' | '2'>('')
  const [activeOnly, setActiveOnly] = useState<'' | 'true' | 'false'>('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingRoute, setEditingRoute] = useState<RouteDetail | null>(null)
  const [detailRouteId, setDetailRouteId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RouteSummary | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['routes', { search, direction, activeOnly, page, pageSize }],
    queryFn: () =>
      routesApi.list({
        search: search || undefined,
        direction: direction ? (Number(direction) as 1 | 2) : undefined,
        isActive: activeOnly ? activeOnly === 'true' : undefined,
        page,
        pageSize,
      }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => routesApi.remove(id),
    onSuccess() {
      toast.success('Route deleted')
      queryClient.invalidateQueries({ queryKey: ['routes'] })
      setDeleteTarget(null)
      setDeleteError(null)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        setDeleteError(
          axiosErr.response.data?.title ??
            'This route has active or scheduled trips and cannot be deleted.',
        )
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to delete route.')
      setDeleteTarget(null)
    },
  })

  async function openEdit(row: RouteSummary) {
    const detail = await routesApi.getById(row.routeId)
    setEditingRoute(detail)
    setFormOpen(true)
  }

  const columns = useMemo<TableColumn<RouteSummary>[]>(
    () => [
      { key: 'routeName', header: 'Name', sortable: true },
      {
        key: 'direction',
        header: 'Direction',
        render: (row) => (
          <Badge variant="outline">{row.direction === 1 ? '→ MCV' : 'MCV →'}</Badge>
        ),
      },
      {
        key: 'isActive',
        header: 'Active',
        render: (row) => (
          <Badge
            className={
              row.isActive
                ? 'border-green-500/30 bg-green-500/15 text-green-400'
                : 'border-zinc-500/30 bg-zinc-500/15 text-zinc-400'
            }
          >
            {row.isActive ? 'Active' : 'Inactive'}
          </Badge>
        ),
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
              onClick={() => setDetailRouteId(row.routeId)}
              aria-label={`View ${row.routeName}`}
            >
              <Eye className="h-4 w-4" />
            </Button>
            {canManage && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => openEdit(row)}
                  aria-label={`Edit ${row.routeName}`}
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
                  aria-label={`Delete ${row.routeName}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        ),
      },
    ],
    [canManage],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Routes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage routes and their ordered stop schedules.
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditingRoute(null)
              setFormOpen(true)
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Route
          </Button>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search route name…"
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
          value={direction}
          onChange={(e) => {
            setDirection(e.target.value as typeof direction)
            setPage(1)
          }}
        >
          <option value="">All directions</option>
          <option value="1">Inbound (→ MCV)</option>
          <option value="2">Outbound (MCV →)</option>
        </select>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          value={activeOnly}
          onChange={(e) => {
            setActiveOnly(e.target.value as typeof activeOnly)
            setPage(1)
          }}
        >
          <option value="">All statuses</option>
          <option value="true">Active only</option>
          <option value="false">Inactive only</option>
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
        getRowId={(row) => row.routeId}
        emptyMessage="No routes found."
      />

      {canManage && (
        <RouteFormModal open={formOpen} onOpenChange={setFormOpen} route={editingRoute} />
      )}

      <RouteDetailDrawer routeId={detailRouteId} onOpenChange={(v) => !v && setDetailRouteId(null)} />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete route?"
        description={
          deleteError ?? `Delete "${deleteTarget?.routeName}"? This cannot be undone.`
        }
        variant="destructive"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.routeId)}
      />
    </div>
  )
}
