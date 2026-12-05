export interface KpiItem {
  id: string
  title: string
  value: string
  numericValue: number
  change: string
  changeType: string
  period: string
  secondaryContext: string
  icon: string
}

export interface TrajectoryPoint {
  month: string
  observedClv: number | null
  predictedClv: number
  confidenceLow: number | null
  confidenceHigh: number | null
}

export interface TierDistributionItem {
  tier: string
  label: string
  customerShare: number
  revenueShare: number
  customerCount: number
  totalRevenue: number
  avgClv: number
}

export interface SegmentHealthItem {
  id: string
  name: string
  tier: string
  customerCount: number
  averageSpend: number
  retentionRate: number
  churnRisk: string
  clvGrowth: string
  status: string
}

export interface ActionableInsightItem {
  id: string
  type: string
  severity: string
  title: string
  description: string
  impactEstimate: string
  recommendedAction: string
  cohortTarget: string
}

export interface ModelSummaryMetadata {
  name: string
  version: string
  lastRunTimestamp: string
  trainingCohortSize: number
  cutoffDate: string
  horizonDays: number
  evaluationStatus: string
}

export interface DashboardSummaryResponse {
  cutoffDate: string
  currency: string
  totalCustomers: number
  historicalRevenue: number
  predictedClvTotal: number
  averageClv: number
  repeatPurchaseRate: number
  highValueCount: number
  atRiskCount: number
  kpis: KpiItem[]
  trajectory: TrajectoryPoint[]
  tierDistribution: TierDistributionItem[]
  segmentHealth: SegmentHealthItem[]
  actionableInsights: ActionableInsightItem[]
  modelMetadata: ModelSummaryMetadata | null
}

export interface CustomerSummary {
  id: string
  name: string
  email: string | null
  company: string | null
  country: string | null
  segment: string
  status: string
  predictedClv: number | null
  historicalRevenue: number
  totalOrders: number
  averageOrderValue: number
  lastPurchaseDate: string | null
  joinedDate: string | null
  churnRisk: 'low' | 'moderate' | 'high' | string
  churnProbability: number
}

export interface CustomerRfmMetrics {
  frequency: number
  recencyDays: number
  monetaryValue: number
  historicalRevenue: number
  snapshotDate: string
  pActive: number | null
}

export interface CustomerPredictionDetails {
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

export interface CustomerDetail extends CustomerSummary {
  rfm: CustomerRfmMetrics | null
  prediction: CustomerPredictionDetails | null
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface SplitMetric {
  metricName: string
  metricValue: number
  sampleCount: number
  isBaseline: boolean
}

export interface MetricComparison {
  metric: string
  baseline: number
  model: number
  improvementPct: number
}

export interface ModelEvaluationResponse {
  modelRunId: string
  modelName: string
  version: string
  cutoffDate: string
  horizonDays: number
  dataSourceVersion: string
  trainingCohortSize: number
  status: string
  splits: Record<string, SplitMetric[]>
  comparison: MetricComparison[]
  limitations: string[]
}

export interface CustomersQueryParams {
  page?: number
  pageSize?: number
  q?: string
  segment?: string
  churnRisk?: string
  country?: string
  sort?: string
  dir?: 'asc' | 'desc'
}
