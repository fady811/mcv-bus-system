import { cn } from '@/lib/utils'
import {
  TripStatus,
  BusStatus,
  RequestStatus,
  IncidentType,
  AttendanceStatus,
  TRIP_STATUS_LABELS,
  BUS_STATUS_LABELS,
  REQUEST_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  ATTENDANCE_STATUS_LABELS,
} from '@/types/enums'

// ── Per-value colour maps (bg + text) ─────────────────────────────────────

const TRIP_STATUS_COLOURS: Record<TripStatus, string> = {
  [TripStatus.Scheduled]:  'bg-blue-500/15 text-blue-400 border-blue-500/30',
  [TripStatus.InProgress]: 'bg-green-500/15 text-green-400 border-green-500/30',
  [TripStatus.Completed]:  'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
  [TripStatus.Cancelled]:  'bg-red-500/15 text-red-400 border-red-500/30',
  [TripStatus.Stale]:      'bg-amber-500/15 text-amber-400 border-amber-500/30',
}

const BUS_STATUS_COLOURS: Record<BusStatus, string> = {
  [BusStatus.Available]:     'bg-green-500/15 text-green-400 border-green-500/30',
  [BusStatus.OnTrip]:        'bg-blue-500/15 text-blue-400 border-blue-500/30',
  [BusStatus.Maintenance]:   'bg-amber-500/15 text-amber-400 border-amber-500/30',
  [BusStatus.OutOfService]:  'bg-red-500/15 text-red-400 border-red-500/30',
}

const REQUEST_STATUS_COLOURS: Record<RequestStatus, string> = {
  [RequestStatus.Pending]:   'bg-amber-500/15 text-amber-400 border-amber-500/30',
  [RequestStatus.Approved]:  'bg-green-500/15 text-green-400 border-green-500/30',
  [RequestStatus.Rejected]:  'bg-red-500/15 text-red-400 border-red-500/30',
  [RequestStatus.Cancelled]: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
}

const INCIDENT_TYPE_COLOURS: Record<IncidentType, string> = {
  [IncidentType.Breakdown]: 'bg-red-500/15 text-red-400 border-red-500/30',
  [IncidentType.Accident]:  'bg-red-600/15 text-red-500 border-red-600/30',
  [IncidentType.Traffic]:   'bg-amber-500/15 text-amber-400 border-amber-500/30',
  [IncidentType.Other]:     'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
}

const ATTENDANCE_STATUS_COLOURS: Record<AttendanceStatus, string> = {
  [AttendanceStatus.Unknown]:         'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
  [AttendanceStatus.Present]:         'bg-green-500/15 text-green-400 border-green-500/30',
  [AttendanceStatus.Absent]:          'bg-red-500/15 text-red-400 border-red-500/30',
  [AttendanceStatus.NotifiedAbsence]: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
}

// Incident severity 1–5: 1=green Low, 2=yellow Medium, 3=orange High,
// 4=red Critical, 5=dark red Critical — five distinct tiers per
// Dashboard_Tasks.md Phase 7, not the generic 3-bucket scheme this used to be.
const SEVERITY_COLOURS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'bg-green-500/15 text-green-400 border-green-500/30',
  2: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  3: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  4: 'bg-red-500/15 text-red-400 border-red-500/30',
  5: 'bg-red-900/40 text-red-300 border-red-800/50',
}

const SEVERITY_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Low',
  2: 'Medium',
  3: 'High',
  4: 'Critical',
  5: 'Critical',
}

// ── Discriminated union of chip variants ──────────────────────────────────

type StatusChipProps =
  | { variant: 'trip';        status: TripStatus }
  | { variant: 'bus';         status: BusStatus }
  | { variant: 'request';     status: RequestStatus }
  | { variant: 'incidentType'; status: IncidentType }
  | { variant: 'severity';    status: 1 | 2 | 3 | 4 | 5 }
  | { variant: 'attendance';  status: AttendanceStatus }

const BASE = 'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium'

/**
 * Single source of truth for status/type colour chips.
 * Pass `variant` to select the enum type and `status` for the value.
 */
export function StatusChip(props: StatusChipProps) {
  let colour: string
  let label: string

  switch (props.variant) {
    case 'trip':
      colour = TRIP_STATUS_COLOURS[props.status]
      label = TRIP_STATUS_LABELS[props.status]
      break
    case 'bus':
      colour = BUS_STATUS_COLOURS[props.status]
      label = BUS_STATUS_LABELS[props.status]
      break
    case 'request':
      colour = REQUEST_STATUS_COLOURS[props.status]
      label = REQUEST_STATUS_LABELS[props.status]
      break
    case 'incidentType':
      colour = INCIDENT_TYPE_COLOURS[props.status]
      label = INCIDENT_TYPE_LABELS[props.status]
      break
    case 'severity':
      colour = SEVERITY_COLOURS[props.status]
      label = SEVERITY_LABELS[props.status]
      break
    case 'attendance':
      colour = ATTENDANCE_STATUS_COLOURS[props.status]
      label = ATTENDANCE_STATUS_LABELS[props.status]
      break
  }

  return <span className={cn(BASE, colour)}>{label}</span>
}
