import type { QueryClient } from '@tanstack/react-query'
import { analyticsService } from '@/services/analytics'
import { getActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { prefetchRoute, shouldAvoidPrefetch } from './prefetch'

const PREFETCH_STALE_MS = 30_000

/**
 * Prefetches both the CustomerProfilePage route chunk and its customer detail query.
 */
export function prefetchCustomerProfile(queryClient: QueryClient, customerId: string): void {
  prefetchRoute('customerProfile')
  if (!customerId || shouldAvoidPrefetch()) return

  const datasetId = getActiveDatasetId()
  void queryClient.prefetchQuery({
    queryKey: datasetId
      ? ['analytics', 'customer', customerId, datasetId]
      : ['analytics', 'customer', customerId],
    queryFn: () => analyticsService.getCustomer(customerId),
    staleTime: PREFETCH_STALE_MS,
  })
}

export function prefetchWorkspaceSummary(queryClient: QueryClient): void {
  if (shouldAvoidPrefetch()) return
  const datasetId = getActiveDatasetId()
  void queryClient.prefetchQuery({
    queryKey: datasetId ? ['analytics', 'summary', datasetId] : ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary(),
    staleTime: PREFETCH_STALE_MS,
  })
}

export function prefetchWorkspaceEvaluation(queryClient: QueryClient): void {
  if (shouldAvoidPrefetch()) return
  const datasetId = getActiveDatasetId()
  void queryClient.prefetchQuery({
    queryKey: datasetId
      ? ['analytics', 'model-evaluation', datasetId]
      : ['analytics', 'model-evaluation'],
    queryFn: () => analyticsService.getModelEvaluation(),
    staleTime: PREFETCH_STALE_MS,
  })
}
