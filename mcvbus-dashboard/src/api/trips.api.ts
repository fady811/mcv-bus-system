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
  ReplaceTripRequest,
  EndTripRequest,
  TripListQuery,
  TripLocationDto,
  AttendanceRecord,
  UpdateAttendanceRequest,
  TripRatingsResponse,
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

  async replace(id: number, body: ReplaceTripRequest): Promise<TripDetail> {
    const { data } = await apiClient.post<TripDetail>(API.TRIP_REPLACE(id), body)
    return data
  },

  /**
   * Admin-initiated end. The doc calls for an Idempotency-Key header, but the
   * live backend (TripsController.EndTrip) doesn't currently read or enforce
   * one — sent anyway per the React_Standards.md convention (see startTrip)
   * so this is forward-compatible if that changes. No dedicated UI trigger
   * yet — Phase 5's Screen Components list doesn't call for one either
   * (needs lat/lng, which doesn't fit a desktop admin action naturally).
   */
  async endTrip(id: number, body: EndTripRequest): Promise<TripDetail> {
    const { data } = await apiClient.post<TripDetail>(API.TRIP_END(id), body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    })
    return data
  },

  async getLocations(id: number, params?: { from?: string; to?: string; simplify?: boolean }): Promise<TripLocationDto[]> {
    const { data } = await apiClient.get<TripLocationDto[]>(API.TRIP_LOCATIONS(id), {
      params: { simplify: true, ...params },
    })
    return data
  },

  async getLatestLocation(id: number): Promise<TripLocationDto | null> {
    const { data } = await apiClient.get<TripLocationDto | null>(API.TRIP_LOCATION_LATEST(id))
    return data
  },

  async getAttendance(id: number): Promise<AttendanceRecord[]> {
    const { data } = await apiClient.get<AttendanceRecord[]>(API.TRIP_ATTENDANCE(id))
    return data
  },

  async updateAttendance(id: number, body: UpdateAttendanceRequest): Promise<void> {
    await apiClient.put(API.TRIP_ATTENDANCE(id), body)
  },

  async getRatings(id: number): Promise<TripRatingsResponse> {
    const { data } = await apiClient.get<TripRatingsResponse>(API.TRIP_RATINGS(id))
    return data
  },
}
