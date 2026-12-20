import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MotionConfig } from 'motion/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/config/constants'
import { ThemeProvider } from '@/context/ThemeProvider'
import { mockModelEvaluation, mockSummaryResponse } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { LiveEvaluationView } from '@/features/model-evaluation/components/LiveEvaluationView'
import { LiveSegmentsView } from '@/features/customer-segments/components/LiveSegmentsView'
import { LiveInsightsView } from '@/features/insights/components/LiveInsightsView'
import { CustomerFilterBar } from '@/features/customers/components/CustomerFilterBar'
import { CustomerCardList } from '@/features/customers/components/CustomerCardList'
import { LiveCustomerProfileView } from '@/features/customers/components/profile/LiveCustomerProfileView'

vi.mock('@/lib/supabase', () => ({
  getSupabase: async () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
      refreshSession: async () => ({ data: { session: null }, error: null }),
    },
  }),
}))

function createTestClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
}

function CustomersLocationSpy() {
  const location = useLocation()
  return (
    <div data-testid="customers-location">
      {location.pathname}
      {location.search}
    </div>
  )
}

describe('Phase 6 Workspace Modules', () => {
  it('formats zero_spend_share as percentage under Measured Value on Evaluation', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/model/evaluation`, () =>
        HttpResponse.json({
          ...mockModelEvaluation,
          splits: {
            test: [
              { metricName: 'MAE', metricValue: 18.4, sampleCount: 120, isBaseline: false },
              {
                metricName: 'zero_spend_share',
                metricValue: 0.423,
                sampleCount: 120,
                isBaseline: false,
              },
            ],
          },
        }),
      ),
    )

    render(
      <ThemeProvider>
        <MotionConfig reducedMotion="always">
          <QueryClientProvider client={createTestClient()}>
            <MemoryRouter>
              <LiveEvaluationView />
            </MemoryRouter>
          </QueryClientProvider>
        </MotionConfig>
      </ThemeProvider>,
    )

    expect(await screen.findByText('Measured Value')).toBeInTheDocument()
    expect(screen.getByText('42.3%')).toBeInTheDocument()
  })

  it('renders Segments KPI strip and clickable directory filter links', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/summary`, () =>
        HttpResponse.json({
          ...mockSummaryResponse,
          tierDistribution: [
            {
              tier: 'Champions',
              label: 'Champions',
              customerShare: 35.0,
              revenueShare: 62.5,
              customerCount: 14,
              totalRevenue: 4500,
              avgClv: 320,
            },
          ],
          segmentHealth: [
            {
              id: 'seg-champ',
              name: 'Champions',
              tier: 'Champions',
              customerCount: 14,
              averageSpend: 310,
              retentionRate: 88.2,
              churnRisk: 'low',
              clvGrowth: null,
              status: 'active',
            },
          ],
        }),
      ),
    )

    render(
      <ThemeProvider>
        <MotionConfig reducedMotion="always">
          <QueryClientProvider client={createTestClient()}>
            <MemoryRouter>
              <LiveSegmentsView />
            </MemoryRouter>
          </QueryClientProvider>
        </MotionConfig>
      </ThemeProvider>,
    )

    expect(await screen.findByText('Total Classified Segments')).toBeInTheDocument()
    expect(screen.getByText('62.5% revenue share · 14 buyers')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Filter' })).toHaveAttribute(
      'href',
      '/app/customers?segment=Champions',
    )
  })

  it('filters Insights by severity and links INS-RISK-NEGATIVE-NET to sorted historical net view', async () => {
    const user = userEvent.setup()
    server.use(
      http.get(`${API_BASE_URL}/api/v1/summary`, () =>
        HttpResponse.json({
          ...mockSummaryResponse,
          actionableInsights: [
            {
              id: 'INS-RETENTION-AT-RISK',
              type: 'retention',
              severity: 'high',
              title: 'At-risk repeat cohort requires outreach',
              description: 'Repeat buyers silent >120d.',
              impactEstimate: 'GBP 800.00 exposure',
              recommendedAction: 'Launch reorder reminder',
              cohortTarget: 'At Risk',
            },
            {
              id: 'INS-RISK-NEGATIVE-NET',
              type: 'risk',
              severity: 'medium',
              title: 'Non-positive net revenue accounts detected',
              description: 'Returns exceed purchases.',
              impactEstimate: 'GBP 120.00 credit exposure',
              recommendedAction: 'Suppress discount promos',
              cohortTarget: 'At Risk',
            },
          ],
        }),
      ),
    )

    render(
      <ThemeProvider>
        <QueryClientProvider client={createTestClient()}>
          <MemoryRouter>
            <LiveInsightsView />
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByText('At-risk repeat cohort requires outreach')).toBeInTheDocument()
    expect(screen.getByText('Non-positive net revenue accounts detected')).toBeInTheDocument()

    const links = screen.getAllByRole('link', { name: /Inspect cohort/i })
    expect(links[1]).toHaveAttribute('href', '/app/customers?sort=historicalRevenue&dir=asc')

    const filterGroup = screen.getByRole('group', { name: 'Filter insights by severity' })
    await user.click(within(filterGroup).getByRole('button', { name: /High/i }))
    expect(screen.getByText('At-risk repeat cohort requires outreach')).toBeInTheDocument()
    expect(screen.queryByText('Non-positive net revenue accounts detected')).not.toBeInTheDocument()
  })

  it('renders dynamic segment dropdown, mobile quick-inspect button, and preserves directory search on profile back', async () => {
    const user = userEvent.setup()
    const onSegmentChange = vi.fn()
    const onPreviewCustomer = vi.fn()

    render(
      <QueryClientProvider client={createTestClient()}>
        <MemoryRouter>
          <CustomerFilterBar
            searchQuery=""
            onSearchChange={vi.fn()}
            segmentFilter="all"
            onSegmentChange={onSegmentChange}
            availableSegments={['Champions', 'VIP Cohort']}
            churnRiskFilter="all"
            onChurnRiskChange={vi.fn()}
            onResetFilters={vi.fn()}
            hasActiveFilters={false}
            totalFiltered={2}
            totalAll={2}
          />
          <CustomerCardList
            customers={[
              {
                id: 'CUST-001',
                name: 'Ada Lovelace',
                email: null,
                company: null,
                country: 'UK',
                segment: 'VIP Cohort',
                status: 'active',
                predictedClv: 210,
                historicalRevenue: 300,
                totalOrders: 4,
                averageOrderValue: 75,
                lastPurchaseDate: '2025-11-20',
                joinedDate: '2025-01-10',
                churnRisk: 'low',
                churnProbability: 0.12,
                avatarInitials: 'AL',
                currency: 'GBP',
              },
            ]}
            onSelectCustomer={vi.fn()}
            onPreviewCustomer={onPreviewCustomer}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const select = screen.getByLabelText('Filter by segment')
    await user.selectOptions(select, 'VIP Cohort')
    expect(onSegmentChange).toHaveBeenCalledWith('VIP Cohort')

    await user.click(screen.getByRole('button', { name: 'Quick inspect Ada Lovelace' }))
    expect(onPreviewCustomer).toHaveBeenCalledTimes(1)

    render(
      <ThemeProvider>
        <MotionConfig reducedMotion="always">
          <QueryClientProvider client={createTestClient()}>
            <MemoryRouter
              initialEntries={[
                {
                  pathname: '/app/customers/CUST-001',
                  state: { fromSearch: '?segment=Champions&page=2' },
                },
              ]}
            >
              <Routes>
                <Route path="/app/customers/:customerId" element={<LiveCustomerProfileView />} />
                <Route path="/app/customers" element={<CustomersLocationSpy />} />
              </Routes>
            </MemoryRouter>
          </QueryClientProvider>
        </MotionConfig>
      </ThemeProvider>,
    )

    expect(
      (await screen.findAllByText('Chance still buying (rule-based)')).length,
    ).toBeGreaterThanOrEqual(1)
    await user.click(screen.getByRole('button', { name: /All Customers/i }))
    expect(await screen.findByTestId('customers-location')).toHaveTextContent(
      '/app/customers?segment=Champions&page=2',
    )
  })
})
