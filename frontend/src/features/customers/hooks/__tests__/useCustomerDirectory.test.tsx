import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/config/constants'
import { server } from '@/test/msw/server'
import { useCustomerDirectory } from '../useCustomerDirectory'

vi.mock('@/lib/supabase', () => ({
  getSupabase: async () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
      refreshSession: async () => ({ data: { session: null }, error: null }),
    },
  }),
}))

beforeEach(() => {
  vi.clearAllMocks()
})

function createWrapper(initialEntry = '/app/customers') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
      </QueryClientProvider>
    )
  }
}

describe('useCustomerDirectory', () => {
  it('loads paginated customers and summary KPIs and forwards filter params', async () => {
    const requestedUrls: string[] = []
    server.use(
      http.get(`${API_BASE_URL}/api/v1/customers`, ({ request }) => {
        requestedUrls.push(request.url)
        return HttpResponse.json({
          items: [
            {
              id: 'CUST-001',
              name: 'Ada Lovelace',
              email: 'ada@example.test',
              company: null,
              country: 'United Kingdom',
              segment: 'Champions',
              status: 'active',
              predictedClv: 210,
              historicalRevenue: 300,
              totalOrders: 4,
              averageOrderValue: 75,
              lastPurchaseDate: '2025-11-20',
              joinedDate: '2025-01-10',
              churnRisk: 'low',
              churnProbability: 0.12,
            },
          ],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        })
      }),
    )

    const { result } = renderHook(() => useCustomerDirectory(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.customers).toHaveLength(1)
    })

    expect(result.current.currency).toBe('GBP')
    expect(result.current.customers[0].avatarInitials).toBe('AL')
    expect(result.current.globalKpis.totalCustomers).toBe(2)

    act(() => {
      result.current.setSearchQuery('Ada')
    })

    await waitFor(() => {
      expect(requestedUrls.some((url) => url.includes('q=Ada'))).toBe(true)
    })

    act(() => {
      result.current.setSegmentFilter('Champions')
    })

    await waitFor(() => {
      expect(
        requestedUrls.some((url) => url.includes('q=Ada') && url.includes('segment=Champions')),
      ).toBe(true)
    })
  })

  it('neutralizes formula-injection strings in exported CSV while keeping signed numbers', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/customers`, () =>
        HttpResponse.json({
          items: [
            {
              id: '=CUST-1',
              name: '@EvilName',
              email: 'safe@example.test',
              company: '+CMD|calc',
              country: 'UK',
              segment: 'At Risk',
              status: 'active',
              predictedClv: 50,
              historicalRevenue: -12.75,
              totalOrders: 1,
              averageOrderValue: -12.75,
              lastPurchaseDate: '2025-11-01',
              joinedDate: '2025-01-01',
              churnRisk: 'high',
              churnProbability: 0.8,
            },
          ],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        }),
      ),
    )

    const { result } = renderHook(() => useCustomerDirectory(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.customers).toHaveLength(1)
    })

    let capturedHref = ''
    const origCreateElement = document.createElement.bind(document)
    const createSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName)
      if (tagName.toLowerCase() === 'a') {
        const anchor = el as HTMLAnchorElement
        anchor.click = () => {
          capturedHref = anchor.getAttribute('href') ?? ''
        }
      }
      return el
    })

    act(() => {
      result.current.exportToCsv()
    })

    createSpy.mockRestore()
    const csvText = decodeURIComponent(capturedHref.replace('data:text/csv;charset=utf-8,', ''))
    expect(csvText).toContain('"\'=CUST-1"')
    expect(csvText).toContain('"\'@EvilName"')
    expect(csvText).toContain('"\'+CMD|calc"')
    expect(csvText).toContain('"-12.75"')
  })

  it('surfaces backend error state instead of falling back to mock data', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/customers`, () =>
        HttpResponse.json(
          { error: { code: 'INTERNAL_ERROR', message: 'Database unavailable' } },
          { status: 500 },
        ),
      ),
    )

    const { result } = renderHook(() => useCustomerDirectory(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.error).toBeTruthy()
    })

    expect(result.current.customers).toEqual([])
    expect(result.current.error?.message).toBe('Database unavailable')
  })
})
