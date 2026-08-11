import { apiClient } from './client'
import { API } from '@/lib/constants'
import type { SystemSettings, UpdateSettingsRequest } from '@/types/api.types'

export const settingsApi = {
  async get(): Promise<SystemSettings> {
    const { data } = await apiClient.get<SystemSettings>(API.SETTINGS)
    return data
  },

  // All fields optional — omit a field to keep its current value. The
  // backend re-fetches and returns the full SettingsDto after applying the
  // partial update (SettingsController.UpdateSettings).
  async update(body: UpdateSettingsRequest): Promise<SystemSettings> {
    const { data } = await apiClient.put<SystemSettings>(API.SETTINGS, body)
    return data
  },
}
