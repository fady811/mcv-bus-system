import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants'

interface PaginationOptions {
  defaultPage?: number
  defaultPageSize?: number
  defaultSortBy?: string
  defaultSortDir?: 'asc' | 'desc'
}

/**
 * URL-synced pagination hook.
 * Keeps page / pageSize / sortBy / sortDir in the URL search params so the
 * browser back button and link sharing work correctly.
 */
export function usePagination(options: PaginationOptions = {}) {
  const {
    defaultPage = 1,
    defaultPageSize = DEFAULT_PAGE_SIZE,
    defaultSortBy = '',
    defaultSortDir = 'asc',
  } = options

  const [params, setParams] = useSearchParams()

  const page = Number(params.get('page') ?? defaultPage)
  const pageSize = Number(params.get('pageSize') ?? defaultPageSize)
  const sortBy = params.get('sortBy') ?? defaultSortBy
  const sortDir = (params.get('sortDir') as 'asc' | 'desc') ?? defaultSortDir

  const setPage = useCallback(
    (p: number) =>
      setParams((prev) => {
        prev.set('page', String(p))
        return prev
      }),
    [setParams],
  )

  const setPageSize = useCallback(
    (s: number) =>
      setParams((prev) => {
        prev.set('pageSize', String(s))
        prev.set('page', '1')   // reset to first page on size change
        return prev
      }),
    [setParams],
  )

  const setSort = useCallback(
    (by: string, dir: 'asc' | 'desc' = 'asc') =>
      setParams((prev) => {
        prev.set('sortBy', by)
        prev.set('sortDir', dir)
        prev.set('page', '1')
        return prev
      }),
    [setParams],
  )

  const reset = useCallback(
    () =>
      setParams((prev) => {
        prev.delete('page')
        prev.delete('pageSize')
        prev.delete('sortBy')
        prev.delete('sortDir')
        return prev
      }),
    [setParams],
  )

  return { page, pageSize, sortBy, sortDir, setPage, setPageSize, setSort, reset }
}
