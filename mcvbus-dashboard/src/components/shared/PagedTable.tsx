/**
 * Generic sortable paginated table.
 *
 * Columns are defined outside the parent component (or memoised) to avoid
 * re-creating the array on every render — which would break memoisation of
 * child rows. See React_Standards.md §11.
 */
import { useMemo, useCallback } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react'

// ── Types ─────────────────────────────────────────────────────────────────

export interface TableColumn<T> {
  /** Key used for sort + default cell accessor */
  key: string
  header: string
  /** If true the header is clickable for sort */
  sortable?: boolean
  /** Custom cell renderer — falls back to `String(row[key])` */
  render?: (row: T) => React.ReactNode
  className?: string
  headerClassName?: string
}

interface PagedTableProps<T> {
  data: T[]
  columns: TableColumn<T>[]
  totalCount: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (size: number) => void
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  onSortChange?: (by: string, dir: 'asc' | 'desc') => void
  /** Enable row checkboxes. Provide getRowId to identify rows. */
  selectable?: boolean
  selectedIds?: Set<number | string>
  onSelectionChange?: (ids: Set<number | string>) => void
  getRowId?: (row: T) => number | string
  /** Extra className per row — e.g. a pulsing border on unresolved critical incidents */
  getRowClassName?: (row: T) => string | undefined
  /** Called when user clicks CSV export; caller handles actual export logic */
  onExportCsv?: () => void
  isLoading?: boolean
  emptyMessage?: string
  /** Additional class on the outer wrapper */
  className?: string
}

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

// ── Component ─────────────────────────────────────────────────────────────

export function PagedTable<T extends object>({
  data,
  columns,
  totalCount,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sortBy,
  sortDir,
  onSortChange,
  selectable = false,
  selectedIds,
  onSelectionChange,
  getRowId,
  getRowClassName,
  onExportCsv,
  isLoading = false,
  emptyMessage = 'No results found.',
  className,
}: PagedTableProps<T>) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const allCurrentIds = useMemo(
    () => (selectable && getRowId ? data.map(getRowId) : []),
    [data, selectable, getRowId],
  )
  const allSelected =
    selectable &&
    allCurrentIds.length > 0 &&
    allCurrentIds.every((id) => selectedIds?.has(id))
  const someSelected = selectable && allCurrentIds.some((id) => selectedIds?.has(id))

  const handleHeaderCheck = useCallback(() => {
    if (!onSelectionChange) return
    if (allSelected) {
      const next = new Set(selectedIds)
      allCurrentIds.forEach((id) => next.delete(id))
      onSelectionChange(next)
    } else {
      const next = new Set(selectedIds)
      allCurrentIds.forEach((id) => next.add(id))
      onSelectionChange(next)
    }
  }, [allSelected, allCurrentIds, selectedIds, onSelectionChange])

  const handleRowCheck = useCallback(
    (id: number | string) => {
      if (!onSelectionChange) return
      const next = new Set(selectedIds)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      onSelectionChange(next)
    },
    [selectedIds, onSelectionChange],
  )

  function handleSort(key: string) {
    if (!onSortChange) return
    if (sortBy === key) {
      onSortChange(key, sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      onSortChange(key, 'asc')
    }
  }

  function SortIcon({ col }: { col: TableColumn<T> }) {
    if (!col.sortable) return null
    if (sortBy !== col.key) return <ChevronsUpDown className="ml-1 h-3.5 w-3.5 text-muted-foreground/50" />
    return sortDir === 'asc'
      ? <ChevronUp className="ml-1 h-3.5 w-3.5 text-primary" />
      : <ChevronDown className="ml-1 h-3.5 w-3.5 text-primary" />
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* Export button */}
      {onExportCsv && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={onExportCsv}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border">
              {selectable && (
                <TableHead className="w-10">
                  <Checkbox
                    checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                    onCheckedChange={handleHeaderCheck}
                    aria-label="Select all on this page"
                  />
                </TableHead>
              )}
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={cn(
                    'whitespace-nowrap text-xs font-medium text-muted-foreground',
                    col.sortable && 'cursor-pointer select-none hover:text-foreground',
                    col.headerClassName,
                  )}
                  onClick={col.sortable ? () => handleSort(col.key) : undefined}
                >
                  <span className="inline-flex items-center">
                    {col.header}
                    <SortIcon col={col} />
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: Math.min(pageSize, 5) }).map((_, i) => (
                <TableRow key={i} className="border-border">
                  {selectable && (
                    <TableCell>
                      <Skeleton className="h-4 w-4 rounded" />
                    </TableCell>
                  )}
                  {columns.map((col) => (
                    <TableCell key={col.key}>
                      <Skeleton className="h-4 w-full max-w-[120px] rounded" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : data.length === 0 ? (
              <TableRow className="border-border hover:bg-transparent">
                <TableCell
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="h-32 text-center text-sm text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              data.map((row, i) => {
                const id = getRowId ? getRowId(row) : i
                const isSelected = selectable && selectedIds?.has(id)
                return (
                  <TableRow
                    key={id}
                    className={cn(
                      'border-border transition-colors',
                      isSelected && 'bg-primary/5',
                      getRowClassName?.(row),
                    )}
                  >
                    {selectable && (
                      <TableCell>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => handleRowCheck(id)}
                          aria-label={`Select row ${i + 1}`}
                        />
                      </TableCell>
                    )}
                    {columns.map((col) => (
                      <TableCell
                        key={col.key}
                        className={cn('text-sm', col.className)}
                      >
                        {col.render
                          ? col.render(row)
                          : String((row as Record<string, unknown>)[col.key] ?? '—')}
                      </TableCell>
                    ))}
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <span>
            {totalCount === 0
              ? '0 results'
              : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, totalCount)} of ${totalCount}`}
          </span>
          {onPageSizeChange && (
            <select
              className="rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page <= 1 || isLoading}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[80px] text-center text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page >= totalPages || isLoading}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
