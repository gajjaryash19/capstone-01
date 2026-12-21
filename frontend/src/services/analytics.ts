import { API_BASE_URL } from '@/config/constants'
import { apiClient } from '@/lib/api-client'
import { getSupabase } from '@/lib/supabase'
import { getActiveDatasetId } from '@/features/datasets/useActiveDataset'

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
  insufficientHistory?: boolean
}

export interface ForecastDriverItem {
  feature: string
  label: string
  value: number
  cohortMedian: number
  direction: 'up' | 'down' | 'neutral' | string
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
  drivers?: ForecastDriverItem[]
  insufficientHistory?: boolean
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
  driftSummary?: {
    comparedRunId: string
    comparedDatasetId: string
    hasDrift: boolean
    alerts: Array<{
      metric: string
      label: string
      previousValue: number
      currentValue: number
      relativeShiftPct: number
      message: string
    }>
  } | null
  topProducts?: {
    topSelling: Array<{ product: string; revenue: number; orders: number }>
    highReturn: Array<{ product: string; returnAmount: number; returnLines: number }>
  } | null
}

export interface ModelEvaluationDiagnostics {
  gainsLift?: Array<{
    stage: string
    model: string
    decile: number
    customerShare: number
    cumulativeRevenueCapture: number | null
    liftVsRandom: number | null
    customersIncluded: number
  }>
  spearmanRank?: number | null
  intervalCoverage80?: number | null
  bootstrapComparisons?: Array<{
    baselineName: string
    metric: string
    meanImprovement: number
    ciLow: number
    ciHigh: number
    pModelBetter: number
    significant: boolean
    nResamples: number
  }>
  classifierVsRules?: {
    sampleCount: number
    positiveRate: number
    classifierModel: string
    classifierRocAuc: number
    classifierBrier: number
    classifierAccuracy: number
    ruleBasedRocAuc: number
    ruleBasedBrier: number
    ruleBasedAccuracy: number
  } | null
  permutationImportance?: Array<{
    feature: string
    label: string
    importance: number
  }>
  rollingWindows?: Array<{
    trainingCutoff?: string
    evaluationStart?: string
    evaluationEndExclusive?: string
    bias?: number
    previous90Mae?: number
    window: string
    sampleCount: number
    mae: number
    rmse: number
  }>
  tuningTrials?: Array<{
    trial: number
    params: Record<string, unknown>
    valMae: number
    valRmse: number
  }>
  insufficientHistoryCount?: number
}

export interface ModelRunHistoryItem {
  modelRunId: string
  datasetId: string
  modelName: string
  version: string
  cutoffDate: string
  horizonDays: number
  currency: string
  trainingCohortSize: number
  status: string
  seed: number | null
  dataHash: string | null
  artifactHash: string | null
  artifactSizeBytes: number | null
  createdAt: string
}

export interface ModelRunHistoryResponse {
  runs: ModelRunHistoryItem[]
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
  seed?: number | null
  dataHash?: string | null
  artifactHash?: string | null
  artifactSizeBytes?: number | null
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
  diagnostics?: ModelEvaluationDiagnostics | null
  limitations: string[]
}

export interface WorkspaceDatasetItem {
  datasetId: string
  ownerId: string
  name: string
  sourceFilename: string | null
  currency: string
  horizonDays: number
  dateMin: string | null
  dateMax: string | null
  status: string
  retrainSchedule?: 'manual' | 'weekly' | 'monthly' | string
  customerCount: number
  modelRunId: string | null
  isDemo: boolean
  isEditable: boolean
  createdAt: string | null
}

export interface DatasetListResponse {
  workspaceName: string
  activeDatasetId: string
  activeOwnerId: string
  datasets: WorkspaceDatasetItem[]
}

export interface DatasetUpdatePayload {
  name?: string
  currency?: string
  horizonDays?: number
  retrainSchedule?: 'manual' | 'weekly' | 'monthly'
}

export interface WorkspaceMemberItem {
  id: string
  memberEmail: string
  role: string
  status: string
  createdAt: string
}

export interface WorkspaceMemberListResponse {
  members: WorkspaceMemberItem[]
}

export interface ActionCustomerItem {
  email?: string | null
  customerId: string
  name: string | null
  country: string | null
  segment: string | null
  churnRisk: string | null
  recencyDays: number
  totalOrders: number
  historicalRevenue: number
  predictedClv: number | null
  pActive: number | null
  reason: string
}

export interface ActionCenterResponse {
  datasetId: string
  currency: string
  cutoffDate: string | null
  bestGoingQuiet: ActionCustomerItem[]
  likelyToBuySoon: ActionCustomerItem[]
  sleepingCustomers: ActionCustomerItem[]
}

export interface AuditLogItem {
  id: string
  action: string
  resourceType: string
  resourceId: string | null
  resourceName: string | null
  details: Record<string, unknown> | null
  createdAt: string
}

export interface AuditLogListResponse {
  events: AuditLogItem[]
}

export interface WorkspaceDeleteResponse {
  status: string
  datasetsDeleted: number
  uploadJobsDeleted: number
  customersDeleted: number
}

export interface CustomerListParams {
  page: number
  pageSize: number
  q?: string
  segment?: string
  churnRisk?: string
  datasetId?: string | null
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

function resolveDatasetId(explicitDatasetId?: string | null): string | undefined {
  const chosen = explicitDatasetId !== undefined ? explicitDatasetId : getActiveDatasetId()
  return chosen || undefined
}

export const analyticsService = {
  getSummary: (segment = 'all', datasetId?: string | null) =>
    apiClient<DashboardSummaryResponse>(
      `/api/v1/summary?${toQueryString({ segment, datasetId: resolveDatasetId(datasetId) })}`,
    ),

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
        datasetId: resolveDatasetId(params.datasetId),
      })}`,
    ),

  getCustomer: (customerId: string, datasetId?: string | null) => {
    const query = toQueryString({ datasetId: resolveDatasetId(datasetId) })
    const base = `/api/v1/customers/${encodeURIComponent(customerId)}`
    return apiClient<CustomerDetailResponse>(query ? `${base}?${query}` : base)
  },

  getModelEvaluation: (datasetId?: string | null) => {
    const query = toQueryString({ datasetId: resolveDatasetId(datasetId) })
    return apiClient<ModelEvaluationResponse>(
      query ? `/api/v1/model/evaluation?${query}` : '/api/v1/model/evaluation',
    )
  },

  getModelRuns: (datasetId?: string | null) => {
    const query = toQueryString({ datasetId: resolveDatasetId(datasetId) })
    return apiClient<ModelRunHistoryResponse>(
      query ? `/api/v1/model/runs?${query}` : '/api/v1/model/runs',
    )
  },

  downloadDatasetCustomersCsv: async (
    datasetId: string,
    filters?: { segment?: string; churnRisk?: string },
  ): Promise<void> => {
    const query = toQueryString({
      segment: filters?.segment,
      churnRisk: filters?.churnRisk,
    })
    const path = `/api/v1/datasets/${encodeURIComponent(datasetId)}/export/customers.csv${
      query ? `?${query}` : ''
    }`
    const supabase = await getSupabase()
    const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null
    const headers: Record<string, string> = {}
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    const resp = await fetch(`${API_BASE_URL}${path}`, { headers })
    if (!resp.ok) {
      throw new Error(`Export failed (${resp.status}).`)
    }
    const blob = await resp.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `vyora_${datasetId}_customers.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  },

  getWorkspaceMembers: () => apiClient<WorkspaceMemberListResponse>('/api/v1/workspace/members'),

  inviteWorkspaceMember: (payload: { email: string; role: 'viewer' | 'editor' }) =>
    apiClient<WorkspaceMemberItem>('/api/v1/workspace/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeWorkspaceMember: (memberId: string) =>
    apiClient<void>(`/api/v1/workspace/members/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    }),

  getDatasets: () => apiClient<DatasetListResponse>('/api/v1/datasets'),

  updateDataset: (datasetId: string, payload: DatasetUpdatePayload) =>
    apiClient<WorkspaceDatasetItem>(`/api/v1/datasets/${encodeURIComponent(datasetId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteDataset: (datasetId: string) =>
    apiClient<void>(`/api/v1/datasets/${encodeURIComponent(datasetId)}`, {
      method: 'DELETE',
    }),

  deleteWorkspaceData: () =>
    apiClient<WorkspaceDeleteResponse>('/api/v1/workspace', {
      method: 'DELETE',
    }),

  getAuditLogs: (limit = 25) =>
    apiClient<AuditLogListResponse>(
      `/api/v1/audit-logs?limit=${encodeURIComponent(String(limit))}`,
    ),

  getActions: (limit = 15, datasetId?: string | null) =>
    apiClient<ActionCenterResponse>(
      `/api/v1/actions?${toQueryString({
        limit,
        datasetId: resolveDatasetId(datasetId),
      })}`,
    ),
}
