export type ChurnRiskLevel = 'low' | 'moderate' | 'high'

export interface CustomerListItem {
  id: string
  name: string | null
  email: string | null
  company: string | null
  country?: string | null
  avatarInitials: string
  segment: string | null
  predictedClv: number | null
  historicalRevenue: number | null
  totalOrders: number | null
  averageOrderValue: number | null
  lastPurchaseDate: string | null
  churnRisk: string | null
  churnProbability: number | null
  joinedDate: string | null
  status: string | null
  currency: string
}

export type CustomerSegmentFilter = string
export type ChurnRiskFilter = 'all' | ChurnRiskLevel

export type CustomerSortField =
  | 'name'
  | 'predictedClv'
  | 'historicalRevenue'
  | 'totalOrders'
  | 'averageOrderValue'
  | 'lastPurchaseDate'
  | 'churnRisk'

export type SortDirection = 'asc' | 'desc'

export interface CustomerDirectoryKpiSummary {
  totalCustomers: number | null
  highValueCustomers: number | null
  atRiskCustomers: number | null
  averageClv: number | null
}
