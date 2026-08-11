import { apiClient } from './client'
import { API } from '@/lib/constants'
import type {
  UserSummary,
  UserDetail,
  UserListQuery,
  CreateUserRequest,
  UpdateUserRequest,
  UserRoute,
  UpdateUserRoutesRequest,
  PagedResult,
} from '@/types/api.types'

export const usersApi = {
  async list(params?: UserListQuery): Promise<PagedResult<UserSummary>> {
    const { data } = await apiClient.get<PagedResult<UserSummary>>(API.USERS, { params })
    return data
  },

  async getById(id: number): Promise<UserDetail> {
    const { data } = await apiClient.get<UserDetail>(API.USER_BY_ID(id))
    return data
  },

  async create(body: CreateUserRequest): Promise<UserDetail> {
    const { data } = await apiClient.post<UserDetail>(API.USERS, body)
    return data
  },

  // rowVersion is always required for PUT — see React_Standards.md §4
  async update(id: number, body: UpdateUserRequest, rowVersion: string): Promise<UserDetail> {
    const { data } = await apiClient.put<UserDetail>(API.USER_BY_ID(id), body, {
      headers: { 'If-Match': rowVersion },
    })
    return data
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(API.USER_BY_ID(id))
  },

  async getRoutes(id: number): Promise<UserRoute[]> {
    const { data } = await apiClient.get<UserRoute[]>(API.USER_ROUTES(id))
    return data
  },

  async updateRoutes(id: number, body: UpdateUserRoutesRequest): Promise<UserRoute[]> {
    const { data } = await apiClient.put<UserRoute[]>(API.USER_ROUTES(id), body)
    return data
  },
}
