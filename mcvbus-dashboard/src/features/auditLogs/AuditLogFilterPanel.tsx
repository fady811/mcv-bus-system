/**
 * AuditLogFilterPanel — user search autocomplete, entity type selector,
 * action filter, date range picker.
 *
 * Entity values are the real EF Core CLR type names the interceptor writes
 * (AuditSaveChangesInterceptor.AuditedTypes) — User, Permission, Route,
 * Stop, Bus, Trip, SystemSettings — not the doc's "Settings" (the actual
 * value on the wire is "SystemSettings"), and "Permission" is a real value
 * the doc omits entirely.
 */
import { useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { DateRangePicker } from '@/features/reports/DateRangePicker'
import { useQuery } from '@tanstack/react-query'
import { usersApi } from '@/api/users.api'
import type { AuditLogQuery } from '@/types/api.types'

const ENTITIES = ['User', 'Permission', 'Route', 'Stop', 'Bus', 'Trip', 'SystemSettings'] as const
const ACTIONS = ['Create', 'Update', 'Delete'] as const

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring'

interface AuditLogFilterPanelProps {
  filters: AuditLogQuery
  onChange: (next: Partial<AuditLogQuery>) => void
  userLabel: string
  onUserLabelChange: (label: string) => void
}

export function AuditLogFilterPanel({ filters, onChange, userLabel, onUserLabelChange }: AuditLogFilterPanelProps) {
  const [userSearchOpen, setUserSearchOpen] = useState(false)

  const { data: userOptions } = useQuery({
    queryKey: ['users', { search: userLabel }],
    queryFn: () => usersApi.list({ search: userLabel, pageSize: 8 }),
    enabled: userLabel.length > 0 && userSearchOpen,
  })

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-56">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Filter by user…"
          value={userLabel}
          onChange={(e) => {
            onUserLabelChange(e.target.value)
            setUserSearchOpen(true)
            if (e.target.value === '') onChange({ userId: undefined })
          }}
          onFocus={() => setUserSearchOpen(true)}
          onBlur={() => setTimeout(() => setUserSearchOpen(false), 150)}
          className="pl-9"
        />
        {userSearchOpen && userOptions && userOptions.items.length > 0 && (
          <div className="absolute z-10 mt-1 w-full rounded-lg border border-border bg-card shadow-lg">
            {userOptions.items.map((u) => (
              <button
                key={u.userId}
                type="button"
                onMouseDown={() => {
                  onChange({ userId: u.userId })
                  onUserLabelChange(u.fullName)
                  setUserSearchOpen(false)
                }}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-white/5"
              >
                {u.fullName} <span className="text-xs text-muted-foreground">({u.employeeNumber})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <select
        className={SELECT_CLASS}
        value={filters.entity ?? ''}
        onChange={(e) => onChange({ entity: e.target.value || undefined })}
      >
        <option value="">All entities</option>
        {ENTITIES.map((e) => (
          <option key={e} value={e}>
            {e}
          </option>
        ))}
      </select>

      <select
        className={SELECT_CLASS}
        value={filters.action ?? ''}
        onChange={(e) => onChange({ action: (e.target.value || undefined) as AuditLogQuery['action'] })}
      >
        <option value="">All actions</option>
        {ACTIONS.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>

      <DateRangePicker
        from={filters.from}
        to={filters.to}
        onChange={(range) => onChange({ from: range.from || undefined, to: range.to || undefined })}
      />
    </div>
  )
}
