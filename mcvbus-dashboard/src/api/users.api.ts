import { apiClient } from './client'
import { API } from '@/lib/constants'
import type { UserSummary, UserListQuery, PagedResult } from '@/types/api.types'

export const usersApi = {
  async list(params?: UserListQuery): Promise<PagedResult<UserSummary>> {
    const { data } = await apiClient.get<PagedResult<UserSummary>>(API.USERS, { params })
    return data
  },
}
