import { apiClient } from './client'
import { API } from '@/lib/constants'
import type {
  LoginRequest,
  LoginResponse,
  RefreshRequest,
  RefreshResponse,
  LogoutRequest,
  UserProfile,
  ChangePasswordRequest,
} from '@/types/api.types'

export const authApi = {
  login(body: LoginRequest) {
    return apiClient.post<LoginResponse>(API.AUTH_LOGIN, body).then((r) => r.data)
  },

  refresh(body: RefreshRequest) {
    return apiClient.post<RefreshResponse>(API.AUTH_REFRESH, body).then((r) => r.data)
  },

  logout(body: LogoutRequest) {
    return apiClient.post<void>(API.AUTH_LOGOUT, body).then((r) => r.data)
  },

  me() {
    return apiClient.get<UserProfile>(API.AUTH_ME).then((r) => r.data)
  },

  changePassword(body: ChangePasswordRequest) {
    return apiClient.post<void>(API.AUTH_CHANGE_PASSWORD, body).then((r) => r.data)
  },
}
