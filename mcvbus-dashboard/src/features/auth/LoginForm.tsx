import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Bus, AlertCircle } from 'lucide-react'
import type { AxiosError } from 'axios'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { GlassCard } from '@/components/shared/GlassCard'
import { useLogin } from './useLogin'
import { cn } from '@/lib/utils'
import type { ApiError } from '@/types/api.types'

// ── Schema ────────────────────────────────────────────────────────────────

const schema = z.object({
  employeeNumber: z.string().min(1, 'Employee number is required'),
  password: z.string().min(1, 'Password is required'),
})
type FormValues = z.infer<typeof schema>

// ── Component ─────────────────────────────────────────────────────────────

export function LoginForm() {
  const mutation = useLogin()
  const [showPassword, setShowPassword] = useState(false)
  const [bannerError, setBannerError] = useState<string | null>(null)
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  // Clear countdown on unmount
  useEffect(() => {
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current)
    }
  }, [])

  function startCountdown(seconds: number) {
    setRetryAfterSeconds(seconds)
    if (countdownRef.current) clearInterval(countdownRef.current)
    countdownRef.current = setInterval(() => {
      setRetryAfterSeconds((s) => {
        if (s <= 1) {
          clearInterval(countdownRef.current!)
          return 0
        }
        return s - 1
      })
    }, 1000)
  }

  async function onSubmit(values: FormValues) {
    setBannerError(null)
    setRetryAfterSeconds(0)

    try {
      const data = await mutation.mutateAsync(values)

      // Client-side role guard: drivers/employees are not dashboard users
      if (data.user.role !== 'Admin' && data.user.role !== 'SuperAdmin') {
        setBannerError('Access denied. This dashboard is for administrators only.')
        return
      }
      // Success path is handled by useLogin's onSuccess (setTokens + navigate)
    } catch (err) {
      const axiosErr = err as AxiosError<ApiError>
      const status = axiosErr.response?.status
      const code   = axiosErr.response?.data?.code
      const apiErrors = axiosErr.response?.data?.errors

      if (status === 403) {
        if (code === 'ACCOUNT_DEACTIVATED') {
          setBannerError('Your account has been deactivated. Contact your administrator.')
        } else {
          // INVALID_CREDENTIALS or any other 403
          setError('password', {
            message: 'Invalid employee number or password.',
          })
        }
        return
      }

      if (status === 422 && apiErrors) {
        // Field-level validation errors from the API
        Object.entries(apiErrors).forEach(([field, messages]) => {
          const key = field.toLowerCase() as keyof FormValues
          if (key === 'employeenumber') {
            setError('employeeNumber', { message: messages[0] })
          } else if (key === 'password') {
            setError('password', { message: messages[0] })
          } else {
            setBannerError(messages[0])
          }
        })
        return
      }

      if (status === 429) {
        const retryAfter = axiosErr.response?.headers?.['retry-after']
        const seconds = retryAfter ? parseInt(String(retryAfter), 10) : 60
        startCountdown(seconds)
        return
      }

      // Network or unexpected error
      setBannerError(
        axiosErr.response?.data?.title ?? 'An unexpected error occurred. Please try again.',
      )
    }
  }

  const isLocked = retryAfterSeconds > 0

  return (
    <GlassCard className="w-full p-8">
      {/* Logo */}
      <div className="mb-8 flex flex-col items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/20 ring-1 ring-primary/30">
          <Bus className="h-6 w-6 text-primary" />
        </div>
        <div className="text-center">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">MCV Bus</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Admin Dashboard</p>
        </div>
      </div>

      {/* Banner errors */}
      {bannerError && (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p className="text-sm text-destructive">{bannerError}</p>
        </div>
      )}

      {/* Rate-limit lockout */}
      {isLocked && (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p className="text-sm text-amber-300">
            Too many attempts. Try again in{' '}
            <span className="font-mono font-semibold">
              {Math.floor(retryAfterSeconds / 60)}:{String(retryAfterSeconds % 60).padStart(2, '0')}
            </span>
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {/* Employee number */}
        <div className="space-y-1.5">
          <Label htmlFor="employeeNumber" className="text-sm font-medium">
            Employee Number
          </Label>
          <Input
            id="employeeNumber"
            type="text"
            autoComplete="username"
            autoFocus
            placeholder="e.g. EMP-0042"
            disabled={mutation.isPending || isLocked}
            className={cn(
              'bg-white/5 border-white/10 focus-visible:ring-primary',
              errors.employeeNumber && 'border-destructive focus-visible:ring-destructive',
            )}
            {...register('employeeNumber')}
          />
          {errors.employeeNumber && (
            <p className="text-xs text-destructive">{errors.employeeNumber.message}</p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-sm font-medium">
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              disabled={mutation.isPending || isLocked}
              className={cn(
                'bg-white/5 border-white/10 pr-10 focus-visible:ring-primary',
                errors.password && 'border-destructive focus-visible:ring-destructive',
              )}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-destructive">{errors.password.message}</p>
          )}
        </div>

        {/* Submit */}
        <Button
          type="submit"
          className="w-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
          disabled={mutation.isPending || isLocked}
        >
          {mutation.isPending ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              Signing in…
            </span>
          ) : (
            'Sign In'
          )}
        </Button>
      </form>
    </GlassCard>
  )
}
