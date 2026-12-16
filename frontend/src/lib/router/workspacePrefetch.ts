import type { QueryClient } from '@tanstack/react-query'
import { analyticsService } from '@/services/analytics'
import { prefetchRoute, shouldAvoidPrefetch } from './prefetch'

const PREFETCH_STALE_MS = 30_000

/**
 * Prefetches both the CustomerProfilePage route chunk and its customer detail query.
 */
export function prefetchCustomerProfile(queryClient: QueryClient, customerId: string): void {
  prefetchRoute('customerProfile')
  if (!customerId || shouldAvoidPrefetch()) return

  void queryClient.prefetchQuery({
    queryKey: ['analytics', 'customer', customerId],
    queryFn: () => analyticsService.getCustomer(customerId),
    staleTime: PREFETCH_STALE_MS,
  })
}

export function prefetchWorkspaceSummary(queryClient: QueryClient): void {
  if (shouldAvoidPrefetch()) return
  void queryClient.prefetchQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary(),
    staleTime: PREFETCH_STALE_MS,
  })
}

export function prefetchWorkspaceEvaluation(queryClient: QueryClient): void {
  if (shouldAvoidPrefetch()) return
  void queryClient.prefetchQuery({
    queryKey: ['analytics', 'model-evaluation'],
    queryFn: () => analyticsService.getModelEvaluation(),
    staleTime: PREFETCH_STALE_MS,
  })
}
