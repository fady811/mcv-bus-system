/** Phase 7 — Incidents list and resolution */
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Eye, CheckCircle2 } from 'lucide-react'
import { PagedTable, type TableColumn } from '@/components/shared/PagedTable'
import { StatusChip } from '@/components/shared/StatusChip'
import { Button } from '@/components/ui/button'
import { SeverityFilter } from '@/features/incidents/SeverityFilter'
import { IsResolvedToggle } from '@/features/incidents/IsResolvedToggle'
import { IncidentDetailDrawer } from '@/features/incidents/IncidentDetailDrawer'
import { ResolveModal } from '@/features/incidents/ResolveModal'
import { usePagination } from '@/hooks/usePagination'
import { usePermission } from '@/hooks/usePermission'
import { PERMISSIONS } from '@/lib/constants'
import { incidentsApi } from '@/api/incidents.api'
import type { IncidentSummary } from '@/types/api.types'

export default function IncidentsPage() {
  const { can } = usePermission()
  const canHandle = can(PERMISSIONS.HandleIncidents)
  const { page, pageSize, setPage } = usePagination()

  const [openOnly, setOpenOnly] = useState(true)
  const [severity, setSeverity] = useState<1 | 2 | 3 | 4 | 5 | ''>('')
  const [detailId, setDetailId] = useState<number | null>(null)
  const [resolvingId, setResolvingId] = useState<number | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['incidents', { openOnly, severity, page, pageSize }],
    queryFn: () =>
      incidentsApi.list({
        isResolved: openOnly ? false : undefined,
        severity: severity || undefined,
        page,
        pageSize,
      }),
  })

  const columns = useMemo<TableColumn<IncidentSummary>[]>(
    () => [
      {
        key: 'reportedAt',
        header: 'Time',
        sortable: true,
        render: (row) => new Date(row.reportedAt).toLocaleString(),
      },
      { key: 'routeName', header: 'Route' },
      {
        key: 'tripId',
        header: 'Trip',
        render: (row) => (
          <Link to={`/trips/${row.tripId}`} className="text-primary hover:underline">
            #{row.tripId}
          </Link>
        ),
      },
      {
        key: 'incidentType',
        header: 'Type',
        render: (row) => <StatusChip variant="incidentType" status={row.incidentType} />,
      },
      {
        key: 'severity',
        header: 'Severity',
        render: (row) => <StatusChip variant="severity" status={row.severity} />,
      },
      {
        key: 'isResolved',
        header: 'Status',
        render: (row) =>
          row.isResolved ? (
            <span className="flex items-center gap-1 text-xs text-green-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Resolved
            </span>
          ) : (
            <span className="text-xs text-red-400">Open</span>
          ),
      },
      {
        key: 'actions',
        header: 'Actions',
        render: (row) => (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDetailId(row.incidentId)}
              aria-label="View incident"
            >
              <Eye className="h-4 w-4" />
            </Button>
            {!row.isResolved && canHandle && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setResolvingId(row.incidentId)}
              >
                Resolve
              </Button>
            )}
          </div>
        ),
      },
    ],
    [canHandle],
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Incidents</h1>
        <p className="mt-1 text-sm text-muted-foreground">Track and resolve trip incidents.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SeverityFilter
          value={severity}
          onChange={(v) => {
            setSeverity(v)
            setPage(1)
          }}
        />
        <IsResolvedToggle
          openOnly={openOnly}
          onChange={(v) => {
            setOpenOnly(v)
            setPage(1)
          }}
        />
      </div>

      <PagedTable
        data={data?.items ?? []}
        columns={columns}
        totalCount={data?.totalCount ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={isLoading}
        getRowId={(row) => row.incidentId}
        emptyMessage="No incidents found."
        // "Critical/High" = severity 3 (High), 4 and 5 (Critical) per Phase 7's colour scheme.
        getRowClassName={(row) =>
          !row.isResolved && row.severity >= 3 ? 'animate-pulse border-l-4 border-l-red-500' : undefined
        }
      />

      <IncidentDetailDrawer incidentId={detailId} onOpenChange={(v) => !v && setDetailId(null)} />
      <ResolveModal
        open={resolvingId !== null}
        onOpenChange={(v) => !v && setResolvingId(null)}
        incidentId={resolvingId}
      />
    </div>
  )
}
