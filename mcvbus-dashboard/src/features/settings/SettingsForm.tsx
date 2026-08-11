/**
 * SettingsForm — one numeric field per section, each with its own
 * save/loading state (per React_Standards.md: save per section, not a
 * single global submit). Optimistic update with rollback on error.
 */
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { GlassCard } from '@/components/shared/GlassCard'
import { settingsApi } from '@/api/settings.api'
import type { ApiError, SystemSettings } from '@/types/api.types'

interface SettingField {
  key: keyof SystemSettings
  label: string
  description: string
  min: number
  max?: number
  suffix: string
}

const FIELDS: SettingField[] = [
  {
    key: 'delayAlertThresholdMinutes',
    label: 'Delay Alert Threshold',
    description: 'Minutes a trip may run late before an admin alert fires.',
    min: 1,
    suffix: 'min',
  },
  {
    key: 'defaultGeofenceRadius',
    label: 'Default Geofence Radius',
    description: 'Radius used for new stops unless overridden.',
    min: 100,
    max: 2000,
    suffix: 'm',
  },
  {
    key: 'locationIntervalSeconds',
    label: 'Location Interval',
    description: 'How often the driver app sends a GPS point.',
    min: 5,
    suffix: 'sec',
  },
  {
    key: 'ratingWindowHours',
    label: 'Rating Window',
    description: 'Hours after a trip ends an employee can still rate it.',
    min: 1,
    suffix: 'hr',
  },
  {
    key: 'etaCacheSeconds',
    label: 'ETA Cache',
    description: 'How long a computed ETA is reused before recalculating.',
    min: 5,
    suffix: 'sec',
  },
]

interface SettingsFormProps {
  settings: SystemSettings
}

export function SettingsForm({ settings }: SettingsFormProps) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState<SystemSettings>(settings)
  const [savingKey, setSavingKey] = useState<keyof SystemSettings | null>(null)

  const mutation = useMutation({
    mutationFn: (key: keyof SystemSettings) => settingsApi.update({ [key]: values[key] }),
    onMutate(key) {
      setSavingKey(key)
      // Optimistic update into the cache; rolled back onError below.
      queryClient.setQueryData<SystemSettings>(['settings'], (prev) =>
        prev ? { ...prev, [key]: values[key] } : prev,
      )
    },
    onSuccess(updated) {
      toast.success('Settings saved')
      queryClient.setQueryData(['settings'], updated)
      setValues(updated)
    },
    onError(err, key) {
      const axiosErr = err as AxiosError<ApiError>
      toast.error(axiosErr.response?.data?.title ?? 'Failed to save setting.')
      // Roll back the optimistic write.
      queryClient.setQueryData<SystemSettings>(['settings'], (prev) =>
        prev ? { ...prev, [key]: settings[key] } : prev,
      )
      setValues((prev) => ({ ...prev, [key]: settings[key] }))
    },
    onSettled() {
      setSavingKey(null)
    },
  })

  function isDirty(key: keyof SystemSettings) {
    return values[key] !== settings[key]
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {FIELDS.map((field) => (
        <GlassCard key={field.key} className="space-y-3 p-4">
          <div>
            <Label htmlFor={field.key}>{field.label}</Label>
            <p className="mt-0.5 text-xs text-muted-foreground">{field.description}</p>
          </div>
          <div className="flex items-center gap-2">
            <Input
              id={field.key}
              type="number"
              min={field.min}
              max={field.max}
              value={values[field.key]}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, [field.key]: Number(e.target.value) }))
              }
              className="w-28"
            />
            <span className="text-xs text-muted-foreground">{field.suffix}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="ml-auto"
              disabled={!isDirty(field.key) || (mutation.isPending && savingKey === field.key) || values[field.key] < field.min || (field.max !== undefined && values[field.key] > field.max)}
              onClick={() => mutation.mutate(field.key)}
            >
              {mutation.isPending && savingKey === field.key ? 'Saving…' : 'Save'}
            </Button>
          </div>
          {values[field.key] < field.min && (
            <p className="text-xs text-destructive">Must be at least {field.min}.</p>
          )}
          {field.max !== undefined && values[field.key] > field.max && (
            <p className="text-xs text-destructive">Must be at most {field.max}.</p>
          )}
        </GlassCard>
      ))}

      <GlassCard className="space-y-1 p-4 md:col-span-2">
        <Label>Access Token Lifetime</Label>
        <p className="text-xs text-muted-foreground">
          5 minutes — fixed at deploy time, not adjustable here (changing it requires a redeploy).
        </p>
      </GlassCard>
    </div>
  )
}
