/** Phase 8 — Reports: Punctuality, Attendance, Incidents, Segments, Driver lookup */
import { useState } from 'react'
import { DateRangePicker } from '@/features/reports/DateRangePicker'
import { useDateRange } from '@/hooks/useDateRange'
import { PunctualityTab } from '@/features/reports/PunctualityTab'
import { AttendanceTab } from '@/features/reports/AttendanceTab'
import { IncidentsTab } from '@/features/reports/IncidentsTab'
import { SegmentsTab } from '@/features/reports/SegmentsTab'
import { DriverLookup } from '@/features/reports/DriverLookup'

const TABS = ['Punctuality', 'Attendance', 'Incidents', 'Segments'] as const
type Tab = (typeof TABS)[number]

export default function ReportsPage() {
  const [tab, setTab] = useState<Tab>('Punctuality')
  const { from, to, setRange } = useDateRange()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">Punctuality, attendance, and incident analytics.</p>
        </div>
        <DateRangePicker from={from} to={to} onChange={setRange} />
      </div>

      <div className="flex gap-1.5 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={
              tab === t
                ? 'border-b-2 border-primary px-3 py-2 text-sm font-medium text-foreground'
                : 'border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground'
            }
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Punctuality' && <PunctualityTab from={from} to={to} />}
      {tab === 'Attendance' && <AttendanceTab from={from} to={to} />}
      {tab === 'Incidents' && <IncidentsTab from={from} to={to} />}
      {tab === 'Segments' && <SegmentsTab />}

      <div className="border-t border-border pt-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Driver Lookup</h2>
        <DriverLookup from={from} to={to} />
      </div>
    </div>
  )
}
