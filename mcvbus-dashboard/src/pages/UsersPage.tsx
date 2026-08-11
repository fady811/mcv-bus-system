/** Phase 9 — User management, permissions, route assignments */
import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Plus, Pencil, Trash2, Search, ShieldCheck, Route as RouteIcon } from 'lucide-react'
import { PagedTable, type TableColumn } from '@/components/shared/PagedTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { UserFormModal } from '@/features/users/UserFormModal'
import { PermissionsModal } from '@/features/users/PermissionsModal'
import { RouteAssignmentModal } from '@/features/users/RouteAssignmentModal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { usePagination } from '@/hooks/usePagination'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS } from '@/lib/constants'
import { usersApi } from '@/api/users.api'
import type { ApiError, UserSummary, UserProfile, UserDetail } from '@/types/api.types'

const ROLE_FILTERS: Array<{ label: string; value: UserProfile['role'] | undefined }> = [
  { label: 'All', value: undefined },
  { label: 'Admin', value: 'Admin' },
  { label: 'Driver', value: 'Driver' },
  { label: 'Employee', value: 'Employee' },
]

export default function UsersPage() {
  const { can } = usePermission()
  const canManage = can(PERMISSIONS.ManageUsers)
  // Real backend gate is ManagePermissions, not ManageUsers — verified against
  // PermissionsController.cs. A ManageUsers-only admin should not see the button.
  const canManagePermissions = can(PERMISSIONS.ManagePermissions)
  const queryClient = useQueryClient()
  const { page, pageSize, setPage } = usePagination()

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<UserProfile['role'] | undefined>(undefined)
  const [formOpen, setFormOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<UserDetail | null>(null)
  const [permissionsTarget, setPermissionsTarget] = useState<UserSummary | null>(null)
  const [routesTarget, setRoutesTarget] = useState<UserSummary | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<UserSummary | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['users', { search, role: roleFilter, page, pageSize }],
    queryFn: () => usersApi.list({ search: search || undefined, role: roleFilter, page, pageSize }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => usersApi.remove(id),
    onSuccess() {
      toast.success('User deleted')
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setDeleteTarget(null)
      setDeleteError(null)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        setDeleteError(
          axiosErr.response.data?.title ??
            'This user has active trips, requests, or assignments and cannot be deleted.',
        )
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to delete user.')
      setDeleteTarget(null)
    },
  })

  async function openEdit(row: UserSummary) {
    const detail = await usersApi.getById(row.userId)
    setEditingUser(detail)
    setFormOpen(true)
  }

  const columns = useMemo<TableColumn<UserSummary>[]>(
    () => [
      { key: 'employeeNumber', header: 'Employee No.', sortable: true },
      { key: 'fullName', header: 'Name', sortable: true },
      {
        key: 'role',
        header: 'Role',
        render: (row) => (
          <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
            {row.role}
          </span>
        ),
      },
      {
        key: 'isActive',
        header: 'Active',
        render: (row) => (
          <span className={cn('text-xs font-medium', row.isActive ? 'text-green-400' : 'text-muted-foreground')}>
            {row.isActive ? 'Active' : 'Inactive'}
          </span>
        ),
      },
      {
        key: 'lastLoginAt',
        header: 'Last Login',
        render: (row) => (row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString() : 'Never'),
      },
      ...(canManage
        ? [
            {
              key: 'actions',
              header: 'Actions',
              render: (row: UserSummary) => (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => openEdit(row)}
                    aria-label={`Edit ${row.fullName}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  {/* Backend only allows permissions on Admin-role users — verified
                      live (PUT returns 422 "Permissions can only be assigned to
                      users with the Admin role" for anyone else, see
                      PermissionService.cs). Hiding the button elsewhere avoids a
                      guaranteed error. */}
                  {canManagePermissions && row.role === 'Admin' && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setPermissionsTarget(row)}
                      aria-label={`Permissions for ${row.fullName}`}
                    >
                      <ShieldCheck className="h-4 w-4" />
                    </Button>
                  )}
                  {row.role === 'Employee' && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setRoutesTarget(row)}
                      aria-label={`Routes for ${row.fullName}`}
                    >
                      <RouteIcon className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => {
                      setDeleteTarget(row)
                      setDeleteError(null)
                    }}
                    aria-label={`Delete ${row.fullName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ),
            } satisfies TableColumn<UserSummary>,
          ]
        : []),
    ],
    [canManage, canManagePermissions],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Users</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage employees, drivers, and admins.</p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditingUser(null)
              setFormOpen(true)
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add User
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name or employee no…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="pl-9"
          />
        </div>
        <div className="flex gap-1.5">
          {ROLE_FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => {
                setRoleFilter(f.value)
                setPage(1)
              }}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                roleFilter === f.value
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:text-foreground',
              )}
            >
              {f.label}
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
        getRowId={(row) => row.userId}
        emptyMessage="No users found."
      />

      {canManage && (
        <UserFormModal open={formOpen} onOpenChange={setFormOpen} user={editingUser} />
      )}

      {canManagePermissions && (
        <PermissionsModal
          open={!!permissionsTarget}
          onOpenChange={(v) => !v && setPermissionsTarget(null)}
          user={permissionsTarget}
        />
      )}

      {canManage && (
        <RouteAssignmentModal
          open={!!routesTarget}
          onOpenChange={(v) => !v && setRoutesTarget(null)}
          user={routesTarget}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete user?"
        description={deleteError ?? `Delete "${deleteTarget?.fullName}"? This cannot be undone.`}
        variant="destructive"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.userId)}
      />
    </div>
  )
}
