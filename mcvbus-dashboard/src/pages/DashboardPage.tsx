/**
 * DashboardPage — `/` (requires ViewLiveMap permission).
 *
 * Layout (desktop):
 *   ┌──────────────────────────────────────────┐
 *   │ AlertBanner (horizontal scroll)           │
 *   ├──────────────────────────────────────────┤
 *   │ SummaryGrid (9 KPI tiles)                │
 *   ├─────────────────────────┬────────────────┤
 *   │ ActiveTripsMap (60%)    │ Incidents (40%) │
 *   └─────────────────────────┴────────────────┘
 *
 * On mount: fetches /dashboard/alerts and adds them to uiStore so any
 * alerts fired before the SignalR connection was established are shown.
 */
import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { SummaryGrid }          from '@/features/dashboard/SummaryGrid'
import { AlertBanner }          from '@/features/dashboard/AlertBanner'
import { ActiveTripsMap }       from '@/features/dashboard/ActiveTripsMap'
import { RecentIncidentsPanel } from '@/features/dashboard/RecentIncidentsPanel'
import { dashboardApi }         from '@/api/dashboard.api'
import { useUiStore }           from '@/store/ui.store'

export default function DashboardPage() {
  const addAlert = useUiStore((s) => s.addAlert)

  // Back-fill alerts that fired before SignalR connected
  const { data: backfillAlerts } = useQuery({
    queryKey: ['dashboard', 'alerts'],
    queryFn:  dashboardApi.getAlerts,
    staleTime: Infinity, // only fetch once per session; SignalR keeps alerts fresh
  })

  useEffect(() => {
    if (!backfillAlerts) return
    backfillAlerts.forEach((alert) => {
      addAlert({
        title: alert.message,
        variant:
          alert.alertType === 'OpenIncident' ? 'destructive' :
          alert.alertType === 'DelayAlert'   ? 'default'     : 'default',
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backfillAlerts])

  return (
    <div className="flex flex-col gap-5 p-6">
      {/* Alert ribbon — hidden when empty */}
      <AlertBanner />

      {/* 9 KPI tiles */}
      <SummaryGrid />

      {/* Map + incidents panel */}
      <div className="grid h-[480px] grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Live map — 60% */}
        <div className="lg:col-span-3">
          <ActiveTripsMap />
        </div>

        {/* Open incidents panel — 40% */}
        <div className="lg:col-span-2">
          <RecentIncidentsPanel />
        </div>
      </div>
    </div>
  )
}
