import { apiClient } from './client'
import { API } from '@/lib/constants'
import type {
  IncidentSummary,
  IncidentDetail,
  IncidentListQuery,
  ResolveIncidentRequest,
  PagedResult,
} from '@/types/api.types'

export const incidentsApi = {
  async list(params?: IncidentListQuery): Promise<PagedResult<IncidentSummary>> {
    const { data } = await apiClient.get<PagedResult<IncidentSummary>>(API.INCIDENTS, { params })
    return data
  },

  async getById(id: number): Promise<IncidentDetail> {
    const { data } = await apiClient.get<IncidentDetail>(API.INCIDENT_BY_ID(id))
    return data
  },

  // The backend's ResolveIncidentAsync returns IncidentSummaryDto, not
  // IncidentDetailDto as the doc's "Response 200" claims — no busPlate on
  // this response. Typed (and the response body no longer discarded) to
  // match reality.
  async resolve(id: number, body: ResolveIncidentRequest): Promise<IncidentSummary> {
    const { data } = await apiClient.post<IncidentSummary>(API.INCIDENT_RESOLVE(id), body)
    return data
  },
}
