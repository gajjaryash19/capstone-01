import { apiClient } from '@/lib/api-client'

export interface CustomerSummaryResponse {
  id: string
  name: string | null
  email: string | null
  company: string | null
  country: string | null
  segment: string | null
  status: string | null
  predictedClv: number | null
  historicalRevenue: number | null
  totalOrders: number | null
  averageOrderValue: number | null
  lastPurchaseDate: string | null
  joinedDate: string | null
  churnRisk: string | null
  churnProbability: number | null
}

export interface CustomerRfmMetricsResponse {
  frequency: number
  recencyDays: number
  monetaryValue: number
  historicalRevenue: number
  snapshotDate: string
  pActive: number | null
}

export interface CustomerPredictionResponse {
  modelRunId: string
  modelVersion: string
  predicted90dRevenue: number
  predictedOrders: number | null
  confidenceLow: number | null
  confidenceHigh: number | null
  cutoffDate: string
  horizonDays: number
  generatedAt: string
}

export interface CustomerDetailResponse extends CustomerSummaryResponse {
  rfm: CustomerRfmMetricsResponse | null
  prediction: CustomerPredictionResponse | null
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface DashboardKpiResponse {
  id: string
  title: string
  value: string
  numericValue: number | null
  change: string
  changeType: string
  period: string
  secondaryContext: string
  icon: string
}

export interface DashboardSummaryResponse {
  cutoffDate: string | null
  currency: string
  totalCustomers: number
  historicalRevenue: number | null
  predictedClvTotal: number | null
  averageClv: number | null
  repeatPurchaseRate: number | null
  highValueCount: number | null
  atRiskCount: number | null
  kpis: DashboardKpiResponse[]
  trajectory: Array<{
    month: string
    observedClv: number | null
    predictedClv: number | null
    confidenceLow: number | null
    confidenceHigh: number | null
  }>
  tierDistribution: Array<{
    tier: string
    label: string
    customerShare: number | null
    revenueShare: number | null
    customerCount: number
    totalRevenue: number | null
    avgClv: number | null
  }>
  segmentHealth: Array<{
    id: string
    name: string
    tier: string
    customerCount: number
    averageSpend: number | null
    retentionRate: number | null
    churnRisk: string | null
    clvGrowth: string | null
    status: string | null
  }>
  actionableInsights: Array<{
    id: string
    type: string
    severity: string
    title: string
    description: string
    impactEstimate: string
    recommendedAction: string
    cohortTarget: string
  }>
  modelMetadata: {
    name: string
    version: string
    lastRunTimestamp: string
    trainingCohortSize: number
    cutoffDate: string
    horizonDays: number
    evaluationStatus: string
    policyVersion: string | null
    policyStatus: string | null
    currency: string
  } | null
}

export interface ModelEvaluationResponse {
  modelRunId: string
  modelName: string | null
  version: string | null
  cutoffDate: string | null
  horizonDays: number | null
  dataSourceVersion: string | null
  policyVersion: string | null
  policyStatus: string | null
  currency: string | null
  trainingCohortSize: number
  status: string
  splits: Record<
    string,
    Array<{
      metricName: string
      metricValue: number
      sampleCount: number
      isBaseline: boolean
    }>
  >
  comparison: Array<{
    metric: string
    baselineName: string
    baseline: number
    model: number
    improvementPct: number | null
  }>
  limitations: string[]
}

export interface CustomerListParams {
  page: number
  pageSize: number
  q?: string
  segment?: string
  churnRisk?: string
  sort:
    | 'name'
    | 'historicalRevenue'
    | 'totalOrders'
    | 'averageOrderValue'
    | 'lastPurchaseDate'
    | 'churnRisk'
    | 'predictedClv'
  dir: 'asc' | 'desc'
}

function toQueryString(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value))
    }
  }
  return search.toString()
}

export const analyticsService = {
  getSummary: (segment = 'all') =>
    apiClient<DashboardSummaryResponse>(`/api/v1/summary?${toQueryString({ segment })}`),

  getCustomers: (params: CustomerListParams) =>
    apiClient<PaginatedResponse<CustomerSummaryResponse>>(
      `/api/v1/customers?${toQueryString({
        page: params.page,
        pageSize: params.pageSize,
        q: params.q,
        segment: params.segment,
        churnRisk: params.churnRisk,
        sort: params.sort,
        dir: params.dir,
      })}`,
    ),

  getCustomer: (customerId: string) =>
    apiClient<CustomerDetailResponse>(`/api/v1/customers/${encodeURIComponent(customerId)}`),

  getModelEvaluation: () => apiClient<ModelEvaluationResponse>('/api/v1/model/evaluation'),
}
