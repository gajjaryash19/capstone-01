import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MotionConfig } from 'motion/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/config/constants'
import { ThemeProvider } from '@/context/ThemeProvider'
import { mockModelEvaluation, mockSummaryResponse } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { LiveEvaluationView } from '@/features/model-evaluation/components/LiveEvaluationView'
import { LiveCustomerProfileView } from '../LiveCustomerProfileView'

vi.mock('@/lib/supabase', () => ({
  getSupabase: async () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
      refreshSession: async () => ({ data: { session: null }, error: null }),
    },
  }),
}))

describe('Customer profile currency, rule-based labels, and known limitations', () => {
  it('uses active workspace currency instead of hardcoded GBP and labels rule-based scores', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/summary`, () =>
        HttpResponse.json({
          ...mockSummaryResponse,
          currency: 'USD',
        }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <ThemeProvider>
        <MotionConfig reducedMotion="always">
          <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/app/customers/CUST-001']}>
              <Routes>
                <Route path="/app/customers/:customerId" element={<LiveCustomerProfileView />} />
              </Routes>
            </MemoryRouter>
          </QueryClientProvider>
        </MotionConfig>
      </ThemeProvider>,
    )

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText(/include returns and are shown in USD/i)).toBeInTheDocument()
    expect(await screen.findByText('$210.00')).toBeInTheDocument()
    expect(screen.getByText('Simple-rule risk score')).toBeInTheDocument()
    expect(screen.getByText('Risk level (simple rule)')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ada@example.test' })).toHaveAttribute(
      'href',
      'mailto:ada@example.test',
    )
    expect(screen.getByRole('link', { name: /Known limitations/i })).toHaveAttribute(
      'href',
      '/app/evaluation#limitations',
    )
  })

  it('renders #limitations section on evaluation view even for short-history runs without holdout splits', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/model/evaluation`, () =>
        HttpResponse.json({
          ...mockModelEvaluation,
          splits: {},
          comparison: [],
          limitations: [],
        }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <LiveEvaluationView />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('No accuracy check yet')).toBeInTheDocument()
    expect(container.querySelector('#limitations')).toBeInTheDocument()
    expect(
      screen.getByText(
        /Estimates sales \(orders minus returns\) for the next 90 days only — not lifetime value/i,
      ),
    ).toBeInTheDocument()
  })
})
