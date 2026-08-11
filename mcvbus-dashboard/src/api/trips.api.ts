import { apiClient } from './client'
import { API } from '@/lib/constants'
import type {
  TripSummary,
  TripDetail,
  CreateTripRequest,
  UpdateTripRequest,
  BulkScheduleRequest,
  BulkScheduleResponse,
  ForceEndTripRequest,
  TripListQuery,
  PagedResult,
} from '@/types/api.types'

export const tripsApi = {
  async list(params?: TripListQuery): Promise<PagedResult<TripSummary>> {
    const { data } = await apiClient.get<PagedResult<TripSummary>>(API.TRIPS, { params })
    return data
  },

  async stale(): Promise<TripSummary[]> {
    const { data } = await apiClient.get<TripSummary[]>(API.TRIPS_STALE)
    return data
  },

  async getById(id: number): Promise<TripDetail> {
    const { data } = await apiClient.get<TripDetail>(API.TRIP_BY_ID(id))
    return data
  },

  async create(body: CreateTripRequest): Promise<TripDetail> {
    const { data } = await apiClient.post<TripDetail>(API.TRIPS, body)
    return data
  },

  async bulkCreate(body: BulkScheduleRequest): Promise<BulkScheduleResponse> {
    const { data } = await apiClient.post<BulkScheduleResponse>(API.TRIPS_BULK, body)
    return data
  },

  // rowVersion is always required for PUT — see React_Standards.md §4
  async update(id: number, body: UpdateTripRequest, rowVersion: string): Promise<TripDetail> {
    const { data } = await apiClient.put<TripDetail>(API.TRIP_BY_ID(id), body, {
      headers: { 'If-Match': rowVersion },
    })
    return data
  },

  async cancel(id: number, rowVersion: string): Promise<void> {
    await apiClient.delete(API.TRIP_BY_ID(id), {
      headers: { 'If-Match': rowVersion },
    })
  },

  async forceEnd(id: number, body: ForceEndTripRequest): Promise<TripDetail> {
    const { data } = await apiClient.post<TripDetail>(API.TRIP_FORCE_END(id), body)
    return data
  },
}
