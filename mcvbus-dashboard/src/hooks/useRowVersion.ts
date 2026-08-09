import { useRef, useCallback } from 'react'

/**
 * Caches the `rowVersion` (ETag) per entity so PUT and DELETE requests can
 * send the If-Match header for optimistic concurrency.
 *
 * Usage:
 *   const { setRowVersion, getIfMatchHeader } = useRowVersion()
 *   // After fetching a user: setRowVersion('user', id, detail.rowVersion)
 *   // Before PUT:           { headers: getIfMatchHeader('user', id) }
 */
export function useRowVersion() {
  // key: `${entity}:${id}` → rowVersion string
  const cache = useRef<Map<string, string>>(new Map())

  const setRowVersion = useCallback(
    (entity: string, id: number | string, version: string) => {
      cache.current.set(`${entity}:${id}`, version)
    },
    [],
  )

  const getRowVersion = useCallback(
    (entity: string, id: number | string): string | undefined =>
      cache.current.get(`${entity}:${id}`),
    [],
  )

  /**
   * Returns `{ 'If-Match': version }` or `{}` when not cached.
   * Spread into Axios config.headers.
   */
  const getIfMatchHeader = useCallback(
    (entity: string, id: number | string): Record<string, string> => {
      const v = cache.current.get(`${entity}:${id}`)
      return v ? { 'If-Match': v } : {}
    },
    [],
  )

  const clearRowVersion = useCallback(
    (entity: string, id: number | string) => {
      cache.current.delete(`${entity}:${id}`)
    },
    [],
  )

  return { setRowVersion, getRowVersion, getIfMatchHeader, clearRowVersion }
}
