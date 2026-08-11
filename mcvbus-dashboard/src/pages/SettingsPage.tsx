/** Phase 10 — System settings (SuperAdmin only) */
import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@/components/ui/skeleton'
import { SettingsForm } from '@/features/settings/SettingsForm'
import { settingsApi } from '@/api/settings.api'

export default function SettingsPage() {
  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.get,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">System-wide tuning values. Each field saves independently.</p>
      </div>

      {isLoading || !settings ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <SettingsForm settings={settings} />
      )}
    </div>
  )
}
