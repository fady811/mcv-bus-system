import { apiClient } from './client'
import { API } from '@/lib/constants'
import type { LiveTripDto } from '@/types/api.types'

export const trackingApi = {
  /** GET /tracking/live — all active trips with latest GPS positions (admin map feed) */
  async getLive(): Promise<LiveTripDto[]> {
    const { data } = await apiClient.get<LiveTripDto[]>(API.TRACKING_LIVE)
    return data
  },
}
