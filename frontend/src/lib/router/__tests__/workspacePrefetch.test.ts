import { beforeEach, describe, expect, it, vi } from 'vitest'
import { analyticsService } from '@/services/analytics'
import { prefetchRoute, shouldAvoidPrefetch } from '../prefetch'
import {
  prefetchCustomerProfile,
  prefetchWorkspaceEvaluation,
  prefetchWorkspaceSummary,
} from '../workspacePrefetch'

vi.mock('@/services/analytics', () => ({
  analyticsService: {
    getCustomer: vi.fn(),
    getSummary: vi.fn(),
    getModelEvaluation: vi.fn(),
  },
}))

vi.mock('../prefetch', async () => {
  const actual = await vi.importActual<typeof import('../prefetch')>('../prefetch')
  return { ...actual, prefetchRoute: vi.fn(), shouldAvoidPrefetch: vi.fn(() => false) }
})

describe('workspace query prefetching', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(shouldAvoidPrefetch).mockReturnValue(false)
  })

  it('prefetches a customer route and query with a stable key and stale time', () => {
    const queryClient = { prefetchQuery: vi.fn().mockResolvedValue(undefined) } as never
    vi.mocked(analyticsService.getCustomer).mockResolvedValue({} as never)

    prefetchCustomerProfile(queryClient, 'customer-42')

    expect(prefetchRoute).toHaveBeenCalledWith('customerProfile')
    expect(queryClient.prefetchQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: ['analytics', 'customer', 'customer-42'],
        staleTime: 30_000,
      }),
    )
    const options = queryClient.prefetchQuery.mock.calls[0][0]
    return options.queryFn().then(() => {
      expect(analyticsService.getCustomer).toHaveBeenCalledWith('customer-42')
    })
  })

  it('prefetches workspace summary and evaluation queries', () => {
    const queryClient = { prefetchQuery: vi.fn().mockResolvedValue(undefined) } as never

    prefetchWorkspaceSummary(queryClient)
    prefetchWorkspaceEvaluation(queryClient)

    expect(queryClient.prefetchQuery).toHaveBeenCalledTimes(2)
    expect(queryClient.prefetchQuery.mock.calls[0][0].queryKey).toEqual(['analytics', 'summary'])
    expect(queryClient.prefetchQuery.mock.calls[1][0].queryKey).toEqual([
      'analytics',
      'model-evaluation',
    ])
  })

  it('skips customer queries without an id or on constrained networks', () => {
    const queryClient = { prefetchQuery: vi.fn() } as never

    prefetchCustomerProfile(queryClient, '')
    expect(prefetchRoute).toHaveBeenCalledWith('customerProfile')
    expect(queryClient.prefetchQuery).not.toHaveBeenCalled()

    vi.mocked(shouldAvoidPrefetch).mockReturnValue(true)
    prefetchWorkspaceSummary(queryClient)
    prefetchWorkspaceEvaluation(queryClient)
    expect(queryClient.prefetchQuery).not.toHaveBeenCalled()
  })
})
