import { apiClient } from './client'
import { API } from '@/lib/constants'
import type {
  BusDto,
  SaveBusRequest,
  PatchBusStatusRequest,
  BusListQuery,
  PagedResult,
} from '@/types/api.types'

export const busesApi = {
  async list(params?: BusListQuery): Promise<PagedResult<BusDto>> {
    const { data } = await apiClient.get<PagedResult<BusDto>>(API.BUSES, { params })
    return data
  },

  async getById(id: number): Promise<BusDto> {
    const { data } = await apiClient.get<BusDto>(API.BUS_BY_ID(id))
    return data
  },

  async create(body: SaveBusRequest): Promise<BusDto> {
    const { data } = await apiClient.post<BusDto>(API.BUSES, body)
    return data
  },

  async update(id: number, body: SaveBusRequest): Promise<BusDto> {
    const { data } = await apiClient.put<BusDto>(API.BUS_BY_ID(id), body)
    return data
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(API.BUS_BY_ID(id))
  },

  async patchStatus(id: number, body: PatchBusStatusRequest): Promise<BusDto> {
    const { data } = await apiClient.patch<BusDto>(API.BUS_STATUS(id), body)
    return data
  },

  async available(at: string, isBackup?: boolean): Promise<BusDto[]> {
    const { data } = await apiClient.get<BusDto[]>(API.BUSES_AVAILABLE, {
      params: { at, isBackup },
    })
    return data
  },
}
