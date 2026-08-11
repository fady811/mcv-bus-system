/** ResolveModal — resolution notes (required, min length). 409 already-resolved shown inline. */
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useUiStore } from '@/store/ui.store'
import { incidentsApi } from '@/api/incidents.api'
import type { ApiError } from '@/types/api.types'

const schema = z.object({
  resolutionNotes: z.string().trim().min(10, 'Resolution notes must be at least 10 characters'),
})
type FormValues = z.infer<typeof schema>

interface ResolveModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  incidentId: number | null
  onResolved?: () => void
}

export function ResolveModal({ open, onOpenChange, incidentId, onResolved }: ResolveModalProps) {
  const queryClient = useQueryClient()
  const [conflictError, setConflictError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { resolutionNotes: '' },
  })

  useEffect(() => {
    if (open) {
      reset({ resolutionNotes: '' })
      setConflictError(null)
    }
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      if (!incidentId) throw new Error('No incident selected')
      return incidentsApi.resolve(incidentId, values)
    },
    onSuccess() {
      toast.success('Incident resolved')
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      useUiStore.getState().decrementOpenIncidents()
      onOpenChange(false)
      onResolved?.()
    },
    onError(err) {
      const axiosErr = err as AxiosError<ApiError>
      if (axiosErr.response?.status === 409) {
        setConflictError(axiosErr.response.data?.title ?? 'This incident has already been resolved.')
        return
      }
      const apiErrors = axiosErr.response?.data?.errors
      if (axiosErr.response?.status === 422 && apiErrors) {
        Object.values(apiErrors).forEach((messages) => toast.error(messages[0]))
        return
      }
      toast.error(axiosErr.response?.data?.title ?? 'Failed to resolve incident.')
    },
  })

  return (
    <Dialog open={open} onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Resolve Incident</DialogTitle>
          <DialogDescription>Describe how this incident was resolved.</DialogDescription>
        </DialogHeader>

        {conflictError && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {conflictError}
          </div>
        )}

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="resolutionNotes">Resolution Notes</Label>
            <Textarea
              id="resolutionNotes"
              placeholder="e.g. Backup bus dispatched, original bus towed for repair"
              disabled={mutation.isPending}
              {...register('resolutionNotes')}
            />
            {errors.resolutionNotes && (
              <p className="text-xs text-destructive">{errors.resolutionNotes.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Resolving…' : 'Resolve Incident'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
