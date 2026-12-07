export type CustomerSegment = 'Enterprise' | 'Mid-Market' | 'Growth' | 'Standard'

export type ChurnRiskLevel = 'low' | 'moderate' | 'high'

export interface CustomerRecord {
  id: string
  name: string
  email: string
  company: string
  avatarInitials: string
  segment: CustomerSegment
  predictedClv: number
  historicalRevenue: number
  totalOrders: number
  averageOrderValue: number
  lastPurchaseDate: string
  churnRisk: ChurnRiskLevel
  churnProbability: number // 0.00 to 1.00
  joinedDate: string
  status: 'active' | 'at-risk' | 'dormant'
}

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
export type ClvTierFilter = 'all' | 'high' | 'mid' | 'standard'

export type CustomerSortField =
  | 'name'
  | 'segment'
  | 'predictedClv'
  | 'historicalRevenue'
  | 'totalOrders'
  | 'averageOrderValue'
  | 'lastPurchaseDate'
  | 'churnRisk'

export type SortDirection = 'asc' | 'desc'

export interface CustomerFilterParams {
  searchQuery: string
  segment: CustomerSegmentFilter
  churnRisk: ChurnRiskFilter
  clvTier: ClvTierFilter
  sortField: CustomerSortField
  sortDirection: SortDirection
  page: number
  pageSize: number
}

export interface CustomerDirectoryKpiSummary {
  totalCustomers: number | null
  highValueCustomers: number | null
  atRiskCustomers: number | null
  averageClv: number | null
}
