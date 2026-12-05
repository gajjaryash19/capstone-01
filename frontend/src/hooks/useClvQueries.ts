import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { clvService } from '@/services/clv'
import type { CustomersQueryParams } from '@/types/api'

export const clvKeys = {
  all: ['clv'] as const,
  summary: (horizon: string, segment: string) =>
    [...clvKeys.all, 'summary', horizon, segment] as const,
  customers: (params: CustomersQueryParams) => [...clvKeys.all, 'customers', params] as const,
  customerDetail: (id: string) => [...clvKeys.all, 'customer', id] as const,
  evaluation: () => [...clvKeys.all, 'evaluation'] as const,
}

export function useDashboardSummary(horizon = '90d', segment = 'all') {
  return useQuery({
    queryKey: clvKeys.summary(horizon, segment),
    queryFn: () => clvService.getDashboardSummary(horizon, segment),
  })
}

export function useCustomersList(params: CustomersQueryParams = {}) {
  return useQuery({
    queryKey: clvKeys.customers(params),
    queryFn: () => clvService.listCustomers(params),
    placeholderData: keepPreviousData,
  })
}

export function useCustomerDetail(customerId: string | undefined) {
  return useQuery({
    queryKey: clvKeys.customerDetail(customerId ?? ''),
    queryFn: () => clvService.getCustomerDetail(customerId!),
    enabled: Boolean(customerId),
  })
}

export function useModelEvaluation() {
  return useQuery({
    queryKey: clvKeys.evaluation(),
    queryFn: () => clvService.getModelEvaluation(),
  })
}
