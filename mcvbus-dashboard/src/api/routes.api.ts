import { apiClient } from './client'
import { API } from '@/lib/constants'
import type {
  RouteSummary,
  RouteDetail,
  SaveRouteRequest,
  RouteListQuery,
  PagedResult,
} from '@/types/api.types'

export const routesApi = {
  async list(params?: RouteListQuery): Promise<PagedResult<RouteSummary>> {
    const { data } = await apiClient.get<PagedResult<RouteSummary>>(API.ROUTES, { params })
    return data
  },

  async getById(id: number): Promise<RouteDetail> {
    const { data } = await apiClient.get<RouteDetail>(API.ROUTE_BY_ID(id))
    return data
  },

  async create(body: SaveRouteRequest): Promise<RouteDetail> {
    const { data } = await apiClient.post<RouteDetail>(API.ROUTES, body)
    return data
  },

  async update(id: number, body: SaveRouteRequest): Promise<RouteDetail> {
    const { data } = await apiClient.put<RouteDetail>(API.ROUTE_BY_ID(id), body)
    return data
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(API.ROUTE_BY_ID(id))
  },
}
