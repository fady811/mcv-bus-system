/** Phase 11 — Audit log viewer (ViewAuditLogs permission) */
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Eye } from 'lucide-react'
import { PagedTable, type TableColumn } from '@/components/shared/PagedTable'
import { Button } from '@/components/ui/button'
import { AuditLogFilterPanel } from '@/features/auditLogs/AuditLogFilterPanel'
import { AuditDiffViewer } from '@/features/auditLogs/AuditDiffViewer'
import { usePagination } from '@/hooks/usePagination'
import { auditLogsApi } from '@/api/auditLogs.api'
import { cn } from '@/lib/utils'
import type { AuditLogItem, AuditLogQuery } from '@/types/api.types'

const ACTION_COLOURS: Record<AuditLogItem['action'], string> = {
  Create: 'bg-green-500/15 text-green-400 border-green-500/30',
  Update: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  Delete: 'bg-red-500/15 text-red-400 border-red-500/30',
}

export default function AuditLogsPage() {
  const { page, pageSize, setPage } = usePagination()
  const [filters, setFilters] = useState<Omit<AuditLogQuery, 'page' | 'pageSize'>>({})
  const [userLabel, setUserLabel] = useState('')
  const [detail, setDetail] = useState<AuditLogItem | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['auditLogs', { ...filters, page, pageSize }],
    queryFn: () => auditLogsApi.list({ ...filters, page, pageSize }),
  })

  function updateFilters(next: Partial<AuditLogQuery>) {
    setFilters((prev) => ({ ...prev, ...next }))
    setPage(1)
  }

  const columns = useMemo<TableColumn<AuditLogItem>[]>(
    () => [
      {
        key: 'createdAt',
        header: 'Timestamp',
        sortable: true,
        render: (row) => new Date(row.createdAt).toLocaleString(),
      },
      { key: 'userName', header: 'User', render: (row) => row.userName ?? 'System' },
      {
        key: 'action',
        header: 'Action',
        render: (row) => (
          <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium', ACTION_COLOURS[row.action])}>
            {row.action}
          </span>
        ),
      },
      { key: 'entity', header: 'Entity' },
      { key: 'entityId', header: 'Entity ID' },
      { key: 'ipAddress', header: 'IP Address', render: (row) => row.ipAddress ?? '—' },
      {
        key: 'actions',
        header: '',
        render: (row) => (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setDetail(row)} aria-label="View diff">
            <Eye className="h-4 w-4" />
          </Button>
        ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Audit Logs</h1>
        <p className="mt-1 text-sm text-muted-foreground">Read-only trail of admin and system actions.</p>
      </div>

      <AuditLogFilterPanel
        filters={filters}
        onChange={updateFilters}
        userLabel={userLabel}
        onUserLabelChange={setUserLabel}
      />

      <PagedTable
        data={data?.items ?? []}
        columns={columns}
        totalCount={data?.totalCount ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={isLoading}
        getRowId={(row) => row.id}
        emptyMessage="No audit log entries found."
      />

      <AuditDiffViewer entry={detail} onOpenChange={(v) => !v && setDetail(null)} />
    </div>
  )
}
