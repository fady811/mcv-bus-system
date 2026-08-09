import { apiClient } from './client'
import { API } from '@/lib/constants'
import type { DashboardSummary, DashboardAlert } from '@/types/api.types'

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    const { data } = await apiClient.get<DashboardSummary>(API.DASHBOARD_SUMMARY)
    return data
  },

  async getAlerts(): Promise<DashboardAlert[]> {
    const { data } = await apiClient.get<DashboardAlert[]>(API.DASHBOARD_ALERTS)
    return data
  },
}
