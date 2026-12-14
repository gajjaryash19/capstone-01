import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MotionConfig } from 'motion/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/config/constants'
import { LiveOverviewView } from '@/features/clv-overview/components/LiveOverviewView'
import { mockSummaryResponse } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { FirstTimeGuideCard } from '../feedback/FirstTimeGuideCard'
import { GlossaryTerm } from '../ui/GlossaryTerm'

vi.mock('@/lib/supabase', () => ({
  getSupabase: async () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
      refreshSession: async () => ({ data: { session: null }, error: null }),
    },
  }),
}))

describe('FirstTimeGuideCard, GlossaryTerm, and empty Overview onboarding', () => {
  it('renders 3 steps, persists dismiss state, and allows reopening', async () => {
    window.localStorage.removeItem('vyora_onboarding_dismissed')
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <FirstTimeGuideCard />
      </MemoryRouter>,
    )

    expect(screen.getByText('How Vyora works in 3 steps')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Try Sample CSV/i })).toHaveAttribute(
      'href',
      '/app/upload?sample=1',
    )

    await user.click(screen.getByRole('button', { name: 'Dismiss 3-step guide' }))
    expect(screen.queryByText('How Vyora works in 3 steps')).not.toBeInTheDocument()
    expect(window.localStorage.getItem('vyora_onboarding_dismissed')).toBe('1')

    await user.click(screen.getByRole('button', { name: /Show 3-Step Quick Guide/i }))
    expect(screen.getByText('How Vyora works in 3 steps')).toBeInTheDocument()
    expect(window.localStorage.getItem('vyora_onboarding_dismissed')).toBeNull()
  })

  it('reveals plain-language definition tooltip on keyboard focus', async () => {
    const user = userEvent.setup()
    render(<GlossaryTerm termKey="cutoff_date" label="Cutoff Date" />)

    await user.tab()
    const trigger = screen.getByRole('button', { name: 'Explain Cutoff Date' })
    expect(trigger).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      /reference date splitting history from the 90-day test window/i,
    )
  })

  it('shows 3-step onboarding and sample CSV CTA when LiveOverviewView has no dataset yet', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/summary`, () =>
        HttpResponse.json({
          ...mockSummaryResponse,
          totalCustomers: 0,
          predictedClvTotal: null,
          historicalRevenue: null,
          modelMetadata: null,
        }),
      ),
      http.get(`${API_BASE_URL}/api/v1/model/evaluation`, () =>
        HttpResponse.json({
          modelRunId: '',
          modelName: null,
          version: null,
          cutoffDate: null,
          horizonDays: null,
          dataSourceVersion: null,
          policyVersion: null,
          policyStatus: null,
          currency: null,
          trainingCohortSize: 0,
          status: 'empty',
          splits: {},
          comparison: [],
          limitations: [],
        }),
      ),
    )

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <MotionConfig reducedMotion="always">
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <LiveOverviewView />
          </MemoryRouter>
        </QueryClientProvider>
      </MotionConfig>,
    )

    expect(await screen.findByText('No live analytics imported')).toBeInTheDocument()
    expect(screen.getByText('How Vyora works in 3 steps')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Try Sample CSV/i })[0]).toHaveAttribute(
      'href',
      '/app/upload?sample=1',
    )
  })
})
