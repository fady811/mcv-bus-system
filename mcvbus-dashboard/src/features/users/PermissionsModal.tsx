/**
 * PermissionsModal — checkbox grid of the permission catalogue, pre-checked
 * from the user's current permissions. Saving requires the SuperAdmin
 * *role* specifically (not just the ManagePermissions permission) — the
 * backend's PUT /users/{id}/permissions is gated by [Authorize(Policy =
 * "Role:SuperAdmin")], stricter than the GETs. Viewing this modal at all
 * needs ManagePermissions, which the caller (UsersPage) already checks
 * before rendering the trigger button.
 */
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Skeleton } from '@/components/ui/skeleton'
import { permissionsApi } from '@/api/permissions.api'
import { usePermission } from '@/hooks/usePermission'
import type { ApiError, UserSummary } from '@/types/api.types'

interface PermissionsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: UserSummary | null
}

export function PermissionsModal({ open, onOpenChange, user }: PermissionsModalProps) {
  const queryClient = useQueryClient()
  const { isSuperAdmin } = usePermission()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmOpen, setConfirmOpen] = useState(false)

  const { data: catalog, isLoading: isCatalogLoading } = useQuery({
    queryKey: ['permissions', 'catalog'],
    queryFn: permissionsApi.catalog,
    enabled: open,
    staleTime: 60 * 60 * 1000, // 1 hour — a static catalogue, per the doc
  })

  const { data: current, isLoading: isCurrentLoading } = useQuery({
    queryKey: ['users', user?.userId, 'permissions'],
    queryFn: () => permissionsApi.getUserPermissions(user!.userId),
    enabled: open && user !== null,
  })

  useEffect(() => {
    if (current) setSelected(new Set(current))
  }, [current])

  const mutation = useMutation({
    mutationFn: () => permissionsApi.updateUserPermissions(user!.userId, { permissionKeys: Array.from(selected) }),
    onSuccess() {
      toast.success('Permissions updated')
      queryClient.invalidateQueries({ queryKey: ['users', user?.userId, 'permissions'] })
      setConfirmOpen(false)
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      toast.error(axiosErr.response?.data?.title ?? 'Failed to update permissions.')
    },
  })

  function toggle(key: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const isSuperAdminUser = user?.role === 'SuperAdmin'
  const isLoading = isCatalogLoading || isCurrentLoading

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Permissions — {user?.fullName}</DialogTitle>
            <DialogDescription>
              {isSuperAdminUser
                ? 'SuperAdmin always has all permissions — this grid has no effect for this account.'
                : 'Grant specific admin permissions to this user.'}
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-full" />
              ))}
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {catalog?.map((p) => (
                <label key={p.permissionId} className="flex items-start gap-2 text-sm">
                  <Checkbox
                    checked={selected.has(p.permissionKey)}
                    onCheckedChange={() => toggle(p.permissionKey)}
                    disabled={isSuperAdminUser || !isSuperAdmin() || mutation.isPending}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-medium text-foreground">{p.permissionKey}</span>
                    <span className="block text-xs text-muted-foreground">{p.description}</span>
                  </span>
                </label>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {isSuperAdmin() && !isSuperAdminUser && (
              <Button type="button" disabled={mutation.isPending || isLoading} onClick={() => setConfirmOpen(true)}>
                Save Permissions
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Change permissions?"
        description="This changes what the admin can do. They may need to sign in again for the change to take effect (permissions are baked into their access token for its 5-minute lifetime)."
        confirmLabel="Save"
        isLoading={mutation.isPending}
        onConfirm={() => mutation.mutate()}
      />
    </>
  )
}
