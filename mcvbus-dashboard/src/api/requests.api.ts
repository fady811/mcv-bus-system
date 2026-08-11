import { apiClient } from './client'
import { API } from '@/lib/constants'
import type {
  RequestDto,
  RequestListQuery,
  ReviewRequestBody,
  RejectRequestBody,
  BulkReviewRequest,
  BulkReviewResponse,
  PendingCountResponse,
  PagedResult,
} from '@/types/api.types'

export const requestsApi = {
  async list(params?: RequestListQuery): Promise<PagedResult<RequestDto>> {
    const { data } = await apiClient.get<PagedResult<RequestDto>>(API.REQUESTS, { params })
    return data
  },

  async pendingCount(): Promise<PendingCountResponse> {
    const { data } = await apiClient.get<PendingCountResponse>(API.REQUESTS_PENDING_COUNT)
    return data
  },

  // If-Match is optional but recommended per the doc — send it when we have
  // a cached rowVersion, omit otherwise rather than sending a bogus header.
  async approve(id: number, body: ReviewRequestBody, rowVersion?: string | null): Promise<RequestDto> {
    const { data } = await apiClient.post<RequestDto>(API.REQUEST_APPROVE(id), body, {
      headers: rowVersion ? { 'If-Match': rowVersion } : undefined,
    })
    return data
  },

  async reject(id: number, body: RejectRequestBody, rowVersion?: string | null): Promise<RequestDto> {
    const { data } = await apiClient.post<RequestDto>(API.REQUEST_REJECT(id), body, {
      headers: rowVersion ? { 'If-Match': rowVersion } : undefined,
    })
    return data
  },

  async bulkReview(body: BulkReviewRequest): Promise<BulkReviewResponse> {
    const { data } = await apiClient.post<BulkReviewResponse>(API.REQUESTS_BULK_REVIEW, body)
    return data
  },
}
