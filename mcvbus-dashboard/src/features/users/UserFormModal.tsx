/**
 * UserFormModal — create/edit a user.
 *
 * employeeNumber and initialPassword are create-only — UpdateUserRequest
 * doesn't carry either field, so they're hidden entirely on edit rather than
 * shown-but-ignored.
 */
import { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { usersApi } from '@/api/users.api'
import { stopsApi } from '@/api/stops.api'
import { usePermission } from '@/hooks/usePermission'
import type { ApiError, UserDetail, UserProfile } from '@/types/api.types'

const ROLES: UserProfile['role'][] = ['Employee', 'Driver', 'Admin', 'SuperAdmin']

const schema = z.object({
  employeeNumber: z.string().min(1, 'Employee number is required'),
  fullName: z.string().min(1, 'Full name is required'),
  phoneNumber: z
    .string()
    .regex(/^\+?[1-9]\d{7,14}$/, 'Use E.164 format, e.g. +201234567890')
    .optional()
    .or(z.literal('')),
  roleName: z.enum(['Employee', 'Driver', 'Admin', 'SuperAdmin']),
  defaultStopId: z.union([z.number(), z.literal('')]),
  canSelectOwnRoute: z.boolean(),
  isActive: z.boolean(),
  initialPassword: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

interface UserFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user?: UserDetail | null
}

export function UserFormModal({ open, onOpenChange, user }: UserFormModalProps) {
  const queryClient = useQueryClient()
  const { isSuperAdmin } = usePermission()
  const isEdit = !!user

  const { data: stopOptions } = useQuery({
    queryKey: ['stops', 'all'],
    queryFn: () => stopsApi.list({ pageSize: 200 }),
    enabled: open,
  })

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      employeeNumber: '',
      fullName: '',
      phoneNumber: '',
      roleName: 'Employee',
      defaultStopId: '',
      canSelectOwnRoute: false,
      isActive: true,
      initialPassword: '',
    },
  })
  const roleName = watch('roleName')

  useEffect(() => {
    if (!open) return
    if (user) {
      reset({
        employeeNumber: user.employeeNumber,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber ?? '',
        roleName: user.role,
        defaultStopId: user.defaultStopId ?? '',
        canSelectOwnRoute: user.canSelectOwnRoute,
        isActive: user.isActive,
        initialPassword: '',
      })
    } else {
      reset({
        employeeNumber: '',
        fullName: '',
        phoneNumber: '',
        roleName: 'Employee',
        defaultStopId: '',
        canSelectOwnRoute: false,
        isActive: true,
        initialPassword: '',
      })
    }
  }, [open, user, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      if (isEdit) {
        return usersApi.update(
          user!.userId,
          {
            fullName: values.fullName,
            phoneNumber: values.phoneNumber || undefined,
            roleName: values.roleName,
            defaultStopId: values.defaultStopId === '' ? null : values.defaultStopId,
            canSelectOwnRoute: values.canSelectOwnRoute,
            isActive: values.isActive,
          },
          user!.rowVersion,
        )
      }
      return usersApi.create({
        employeeNumber: values.employeeNumber,
        fullName: values.fullName,
        phoneNumber: values.phoneNumber || undefined,
        roleName: values.roleName,
        defaultStopId: values.defaultStopId === '' ? undefined : values.defaultStopId,
        canSelectOwnRoute: values.canSelectOwnRoute,
        initialPassword: values.initialPassword || 'ChangeMe@2024',
      })
    },
    onSuccess() {
      toast.success(isEdit ? 'User updated' : 'User created')
      queryClient.invalidateQueries({ queryKey: ['users'] })
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      const status = axiosErr.response?.status
      if (status === 409) {
        setError('employeeNumber', {
          message: axiosErr.response?.data?.title ?? 'An employee with this number already exists.',
        })
        return
      }
      const apiErrors = axiosErr.response?.data?.errors
      if (status === 422 && apiErrors) {
        Object.values(apiErrors).forEach((messages) => toast.error(messages[0]))
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to save user.')
    },
  })

  const availableRoles = ROLES.filter((r) => r !== 'SuperAdmin' || isSuperAdmin())

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit User' : 'Add User'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update this user’s details.' : 'Create a new employee, driver, or admin account.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="employeeNumber">Employee Number</Label>
            <Input
              id="employeeNumber"
              placeholder="e.g. EMP-0042"
              disabled={mutation.isPending || isEdit}
              {...register('employeeNumber')}
            />
            {errors.employeeNumber && <p className="text-xs text-destructive">{errors.employeeNumber.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full Name</Label>
            <Input id="fullName" disabled={mutation.isPending} {...register('fullName')} />
            {errors.fullName && <p className="text-xs text-destructive">{errors.fullName.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phoneNumber">Phone Number</Label>
            <Input id="phoneNumber" placeholder="+201234567890" disabled={mutation.isPending} {...register('phoneNumber')} />
            {errors.phoneNumber && <p className="text-xs text-destructive">{errors.phoneNumber.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="roleName">Role</Label>
            <Controller
              control={control}
              name="roleName"
              render={({ field }) => (
                <select
                  id="roleName"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value as UserProfile['role'])}
                  disabled={mutation.isPending}
                >
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
            />
          </div>

          {roleName === 'Employee' && (
            <div className="space-y-1.5">
              <Label htmlFor="defaultStopId">Default Stop</Label>
              <Controller
                control={control}
                name="defaultStopId"
                render={({ field }) => (
                  <select
                    id="defaultStopId"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    value={field.value}
                    onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : '')}
                    disabled={mutation.isPending}
                  >
                    <option value="">None</option>
                    {stopOptions?.items.map((s) => (
                      <option key={s.stopId} value={s.stopId}>
                        {s.stopName}
                      </option>
                    ))}
                  </select>
                )}
              />
            </div>
          )}

          <Controller
            control={control}
            name="canSelectOwnRoute"
            render={({ field }) => (
              <label className="flex w-fit items-center gap-2 text-sm">
                <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} disabled={mutation.isPending} />
                Can select own route
              </label>
            )}
          />

          {isEdit && (
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <label className="flex w-fit items-center gap-2 text-sm">
                  <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} disabled={mutation.isPending} />
                  Active
                </label>
              )}
            />
          )}

          {!isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="initialPassword">Initial Password</Label>
              <Input
                id="initialPassword"
                type="text"
                placeholder="Defaults to ChangeMe@2024 if left blank"
                disabled={mutation.isPending}
                {...register('initialPassword')}
              />
              <p className="text-xs text-muted-foreground">User should change this via /auth/change-password on first login.</p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create User'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
