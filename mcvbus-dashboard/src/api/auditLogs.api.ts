import { apiClient } from './client'
import { API } from '@/lib/constants'
import type { AuditLogItem, AuditLogQuery, PagedResult } from '@/types/api.types'

export const auditLogsApi = {
  // GetAuditLogsAsync previously returned a bare IReadOnlyList<AuditLogDto>
  // despite the service computing Skip/Take internally — the same
  // pagination-envelope bug found in Stops/Routes/Buses/Requests/Incidents.
  // Fixed backend to wrap in PagedResult<AuditLogDto>.
  async list(params?: AuditLogQuery): Promise<PagedResult<AuditLogItem>> {
    const { data } = await apiClient.get<PagedResult<AuditLogItem>>(API.AUDIT_LOGS, { params })
    return data
  },
}
