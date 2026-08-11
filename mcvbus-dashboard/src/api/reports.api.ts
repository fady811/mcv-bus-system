/**
 * Reports API — every list/detail endpoint here now supports from/to date
 * filtering. It didn't when this phase started: GetPunctualityAsync,
 * GetDriverReportAsync, GetRouteReportAsync, and GetIncidentsReportAsync
 * accepted no date params at all on the backend (always all-time data,
 * despite this phase's own DateRangePicker requirement), and
 * AttendanceReportQuery had no From/To either. Added them backend-side
 * rather than ship a date picker that silently did nothing.
 */
import { apiClient } from './client'
import { API } from '@/lib/constants'
import type {
  PunctualityReport,
  RouteReport,
  DriverReport,
  AttendanceReport,
  IncidentReport,
  DriverRatingSummary,
} from '@/types/api.types'

export interface ReportDateRange {
  from?: string
  to?: string
}

export const reportsApi = {
  async getPunctuality(params?: ReportDateRange): Promise<PunctualityReport> {
    const { data } = await apiClient.get<PunctualityReport>(API.REPORTS_PUNCTUALITY, { params })
    return data
  },

  async getRouteReport(routeId: number, params?: ReportDateRange): Promise<RouteReport> {
    const { data } = await apiClient.get<RouteReport>(API.REPORTS_ROUTE(routeId), { params })
    return data
  },

  async getDriverReport(driverId: number, params?: ReportDateRange): Promise<DriverReport> {
    const { data } = await apiClient.get<DriverReport>(API.REPORTS_DRIVER(driverId), { params })
    return data
  },

  async getAttendance(
    params?: ReportDateRange & { routeId?: number; groupBy?: 'day' | 'week' | 'route' },
  ): Promise<AttendanceReport> {
    const { data } = await apiClient.get<AttendanceReport>(API.REPORTS_ATTENDANCE, { params })
    return data
  },

  async getIncidents(params?: ReportDateRange): Promise<IncidentReport> {
    const { data } = await apiClient.get<IncidentReport>(API.REPORTS_INCIDENTS, { params })
    return data
  },

  async getDriverRatingSummary(driverId: number, params?: ReportDateRange): Promise<DriverRatingSummary> {
    const { data } = await apiClient.get<DriverRatingSummary>(API.DRIVER_RATING_SUMMARY(driverId), { params })
    return data
  },

  /**
   * CSV export — must go through Axios (not a raw <a href>) so the auth
   * header is attached; receives a Blob and triggers a download manually.
   */
  async exportCsv(endpoint: string, params?: Record<string, string | number | undefined>): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(endpoint, {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
    })
    return data
  },
}
