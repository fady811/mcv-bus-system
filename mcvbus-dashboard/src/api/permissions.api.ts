import { apiClient } from './client'
import { API } from '@/lib/constants'
import type { PermissionItem, UserPermissions, UpdateUserPermissionsRequest } from '@/types/api.types'

export const permissionsApi = {
  // Gated by ManagePermissions on the backend, not ManageUsers as the doc
  // implies — verified against PermissionsController.cs. A ManageUsers-only
  // admin without ManagePermissions will 403 on all three of these.
  async catalog(): Promise<PermissionItem[]> {
    const { data } = await apiClient.get<PermissionItem[]>(API.PERMISSIONS_CATALOG)
    return data
  },

  async getUserPermissions(userId: number): Promise<UserPermissions> {
    const { data } = await apiClient.get<UserPermissions>(API.USER_PERMISSIONS(userId))
    return data
  },

  // The PUT itself requires the SuperAdmin role specifically (Role:SuperAdmin
  // policy), a stricter gate than ManagePermissions alone.
  async updateUserPermissions(userId: number, body: UpdateUserPermissionsRequest): Promise<UserPermissions> {
    const { data } = await apiClient.put<UserPermissions>(API.USER_PERMISSIONS(userId), body)
    return data
  },
}
