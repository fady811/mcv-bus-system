import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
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
import { authApi } from '@/api/auth.api'
import { cn } from '@/lib/utils'
import type { ApiError } from '@/types/api.types'

// ── Schema ────────────────────────────────────────────────────────────────

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

// ── Component ─────────────────────────────────────────────────────────────

interface ChangePasswordModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Change-password modal — accessible from the TopBar avatar dropdown.
 * Calls POST /auth/change-password. Server logs out all other sessions on success.
 */
export function ChangePasswordModal({ open, onOpenChange }: ChangePasswordModalProps) {
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      }),
    onSuccess() {
      toast.success('Password changed successfully.')
      reset()
      onOpenChange(false)
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      const status   = axiosErr.response?.status
      const apiErrors = axiosErr.response?.data?.errors

      if (status === 422 && apiErrors) {
        Object.entries(apiErrors).forEach(([field, messages]) => {
          const lower = field.toLowerCase()
          if (lower === 'currentpassword') {
            setError('currentPassword', { message: messages[0] })
          } else if (lower === 'newpassword') {
            setError('newPassword', { message: messages[0] })
          } else {
            toast.error(messages[0])
          }
        })
        return
      }

      toast.error(
        axiosErr.response?.data?.title ?? 'Failed to change password. Please try again.',
      )
    },
  })

  function handleOpenChange(v: boolean) {
    if (!v) reset()
    onOpenChange(v)
  }

  function PasswordInput({
    id,
    show,
    onToggle,
    placeholder,
    disabled,
    field,
    error,
  }: {
    id: string
    show: boolean
    onToggle: () => void
    placeholder: string
    disabled: boolean
    field: keyof FormValues
    error?: string
  }) {
    return (
      <div className="space-y-1.5">
        <div className="relative">
          <Input
            id={id}
            type={show ? 'text' : 'password'}
            placeholder={placeholder}
            disabled={disabled}
            className={cn(
              'pr-10',
              error && 'border-destructive focus-visible:ring-destructive',
            )}
            {...register(field)}
          />
          <button
            type="button"
            onClick={onToggle}
            tabIndex={-1}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="border-border bg-card sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            All other active sessions will be signed out after the change.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit((v) => mutation.mutate(v))}
          noValidate
          className="mt-2 space-y-4"
        >
          {/* Current password */}
          <div className="space-y-1.5">
            <Label htmlFor="currentPassword">Current Password</Label>
            <PasswordInput
              id="currentPassword"
              field="currentPassword"
              show={showCurrent}
              onToggle={() => setShowCurrent((v) => !v)}
              placeholder="Current password"
              disabled={mutation.isPending}
              error={errors.currentPassword?.message}
            />
          </div>

          {/* New password */}
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">New Password</Label>
            <PasswordInput
              id="newPassword"
              field="newPassword"
              show={showNew}
              onToggle={() => setShowNew((v) => !v)}
              placeholder="At least 8 characters"
              disabled={mutation.isPending}
              error={errors.newPassword?.message}
            />
          </div>

          {/* Confirm */}
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <PasswordInput
              id="confirmPassword"
              field="confirmPassword"
              show={showNew}
              onToggle={() => setShowNew((v) => !v)}
              placeholder="Repeat new password"
              disabled={mutation.isPending}
              error={errors.confirmPassword?.message}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                  Saving…
                </span>
              ) : (
                'Change Password'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
