import { apiClient } from '@/lib/api-client'
import type {
  CustomerDetail,
  CustomersQueryParams,
  CustomerSummary,
  DashboardSummaryResponse,
  ModelEvaluationResponse,
  PaginatedResponse,
} from '@/types/api'

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== 'all') {
      sp.set(k, String(v))
    }
  })
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

export const clvService = {
  getDashboardSummary: (horizon = '90d', segment = 'all') =>
    apiClient<DashboardSummaryResponse>(
      `/api/v1/summary${toQueryString({ horizon, segment })}`,
    ),

  listCustomers: (params: CustomersQueryParams = {}) =>
    apiClient<PaginatedResponse<CustomerSummary>>(
      `/api/v1/customers${toQueryString({
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 10,
        q: params.q,
        segment: params.segment,
        churnRisk: params.churnRisk,
        country: params.country,
        sort: params.sort,
        dir: params.dir,
      })}`,
    ),

  getCustomerDetail: (customerId: string) =>
    apiClient<CustomerDetail>(`/api/v1/customers/${encodeURIComponent(customerId)}`),

  getModelEvaluation: () =>
    apiClient<ModelEvaluationResponse>('/api/v1/model-evaluation'),
}
