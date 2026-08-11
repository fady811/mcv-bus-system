import { apiClient } from './client'
import { API } from '@/lib/constants'
import type { StopDto, SaveStopRequest, StopListQuery, PagedResult } from '@/types/api.types'

export const stopsApi = {
  async list(params?: StopListQuery): Promise<PagedResult<StopDto>> {
    const { data } = await apiClient.get<PagedResult<StopDto>>(API.STOPS, { params })
    return data
  },

  async getById(id: number): Promise<StopDto> {
    const { data } = await apiClient.get<StopDto>(API.STOP_BY_ID(id))
    return data
  },

  async create(body: SaveStopRequest): Promise<StopDto> {
    const { data } = await apiClient.post<StopDto>(API.STOPS, body)
    return data
  },

  async update(id: number, body: SaveStopRequest): Promise<StopDto> {
    const { data } = await apiClient.put<StopDto>(API.STOP_BY_ID(id), body)
    return data
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(API.STOP_BY_ID(id))
  },
}
