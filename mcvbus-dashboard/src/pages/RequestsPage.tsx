/** Phase 6 — Requests Queue */
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2 } from 'lucide-react'
import { PagedTable, type TableColumn } from '@/components/shared/PagedTable'
import { StatusChip } from '@/components/shared/StatusChip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ReviewModal } from '@/features/requests/ReviewModal'
import { BulkReviewBar } from '@/features/requests/BulkReviewBar'
import { usePagination } from '@/hooks/usePagination'
import { useUiStore } from '@/store/ui.store'
import { requestsApi } from '@/api/requests.api'
import { RequestType, RequestStatus, REQUEST_TYPE_LABELS } from '@/types/enums'
import type { RequestDto } from '@/types/api.types'

const TYPE_TABS: Array<{ value: RequestType | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: RequestType.RouteChange, label: REQUEST_TYPE_LABELS[RequestType.RouteChange] },
  { value: RequestType.Absence, label: REQUEST_TYPE_LABELS[RequestType.Absence] },
  { value: RequestType.LateArrival, label: REQUEST_TYPE_LABELS[RequestType.LateArrival] },
  { value: RequestType.TemporaryStopChange, label: REQUEST_TYPE_LABELS[RequestType.TemporaryStopChange] },
]

export default function RequestsPage() {
  const setPendingRequestsCount = useUiStore((s) => s.setPendingRequestsCount)
  const { page, pageSize, setPage } = usePagination()

  const [requestType, setRequestType] = useState<RequestType | ''>('')
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>(RequestStatus.Pending)
  const [reviewing, setReviewing] = useState<RequestDto | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<number | string>>(new Set())

  const { data, isLoading } = useQuery({
    queryKey: ['requests', { requestType, statusFilter, page, pageSize }],
    queryFn: () =>
      requestsApi.list({
        requestType: requestType || undefined,
        status: statusFilter || undefined,
        page,
        pageSize,
      }),
  })

  // Sync the sidebar badge from the real count on load — it was previously
  // only ever incremented by the RequestSubmitted SignalR event and started
  // at 0 every session regardless of the actual pending count.
  const { data: pendingCountData } = useQuery({
    queryKey: ['requests', 'pending-count'],
    queryFn: requestsApi.pendingCount,
  })
  useEffect(() => {
    if (pendingCountData) setPendingRequestsCount(pendingCountData.count)
  }, [pendingCountData, setPendingRequestsCount])

  const columns = useMemo<TableColumn<RequestDto>[]>(
    () => [
      { key: 'employeeName', header: 'Employee Name', sortable: true },
      {
        key: 'requestType',
        header: 'Type',
        render: (row) => <Badge variant="outline">{REQUEST_TYPE_LABELS[row.requestType]}</Badge>,
      },
      { key: 'targetDate', header: 'Target Date' },
      {
        key: 'status',
        header: 'Status',
        render: (row) => <StatusChip variant="request" status={row.status} />,
      },
      {
        key: 'createdAt',
        header: 'Submitted At',
        render: (row) => new Date(row.createdAt).toLocaleString(),
      },
      {
        key: 'actions',
        header: 'Actions',
        render: (row) => (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            disabled={row.status !== RequestStatus.Pending}
            onClick={() => setReviewing(row)}
          >
            Review
          </Button>
        ),
      },
    ],
    [],
  )

  const isEmptyPending =
    !isLoading && statusFilter === RequestStatus.Pending && (data?.items.length ?? 0) === 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Requests</h1>
        <p className="mt-1 text-sm text-muted-foreground">Review employee route, absence, and schedule requests.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                setRequestType(tab.value)
                setPage(1)
              }}
              className={
                requestType === tab.value
                  ? 'rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground'
                  : 'rounded-full border border-input px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as RequestStatus | '')
            setPage(1)
          }}
        >
          <option value={RequestStatus.Pending}>Pending</option>
          <option value="">All statuses</option>
          <option value={RequestStatus.Approved}>Approved</option>
          <option value={RequestStatus.Rejected}>Rejected</option>
          <option value={RequestStatus.Cancelled}>Cancelled</option>
        </select>
      </div>

      {isEmptyPending ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card/50 py-16 text-center">
          <CheckCircle2 className="h-8 w-8 text-green-400" />
          <p className="text-sm font-medium text-foreground">No pending requests</p>
        </div>
      ) : (
        <PagedTable
          data={data?.items ?? []}
          columns={columns}
          totalCount={data?.totalCount ?? 0}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          isLoading={isLoading}
          getRowId={(row) => row.requestId}
          emptyMessage="No requests found."
          selectable
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
        />
      )}

      <ReviewModal open={!!reviewing} onOpenChange={(v) => !v && setReviewing(null)} request={reviewing} />

      <BulkReviewBar selectedIds={selectedIds} onClear={() => setSelectedIds(new Set())} />
    </div>
  )
}
