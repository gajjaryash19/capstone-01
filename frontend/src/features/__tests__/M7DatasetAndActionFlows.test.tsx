import type { User } from '@supabase/supabase-js'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MotionConfig } from 'motion/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/config/constants'
import { AuthContext, type AuthContextValue } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeProvider'
import { AppHeader } from '@/components/navigation/AppHeader'
import { ConfidenceQualityBadges } from '@/features/datasets/ConfidenceQualityBadges'
import { WorkspaceDatasetsCard } from '@/features/datasets/WorkspaceDatasetsCard'
import { resetActiveDataset } from '@/features/datasets/useActiveDataset'
import { ActionCenterCard } from '@/features/insights/components/ActionCenterCard'
import { UploadValidationReportCard } from '@/features/data-upload/components/UploadValidationReportCard'
import { LiveCustomerProfileView } from '@/features/customers/components/profile/LiveCustomerProfileView'
import { mockDatasetsResponse } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'

vi.mock('@/lib/supabase', () => ({
  getSupabase: async () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
      refreshSession: async () => ({ data: { session: null }, error: null }),
    },
  }),
}))

const mockAuthValue: AuthContextValue = {
  user: { id: 'user-m7', email: 'shop@example.test' } as User,
  session: null,
  isLoading: false,
  isConfigured: true,
  authEvent: null,
  authError: null,
  clearAuthError: () => undefined,
  signIn: async () => ({ error: null }),
  signInWithGoogle: async () => ({ error: null }),
  signUp: async () => ({ error: null, user: null, session: null }),
  signOut: async () => ({ error: null }),
  resetPasswordForEmail: async () => ({ error: null }),
  updatePassword: async () => ({ error: null }),
  updateProfileName: async () => ({ error: null }),
}

function wrapWithProviders(ui: React.ReactElement, initialEntries = ['/app']) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <ThemeProvider>
      <MotionConfig reducedMotion="always">
        <AuthContext.Provider value={mockAuthValue}>
          <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
          </QueryClientProvider>
        </AuthContext.Provider>
      </MotionConfig>
    </ThemeProvider>,
  )
}

describe('M7 Workspace Dataset Switcher, Validation Report, Action Center, and Settings', () => {
  beforeEach(() => {
    resetActiveDataset()
  })

  it('switches workspace dataset from AppHeader dropdown', async () => {
    const user = userEvent.setup()
    server.use(
      http.get(`${API_BASE_URL}/api/v1/datasets`, () =>
        HttpResponse.json({
          workspaceName: 'My Store',
          activeDatasetId: 'demo-uci-retail-v1',
          activeOwnerId: 'system',
          datasets: [
            ...mockDatasetsResponse.datasets,
            {
              datasetId: 'job-shop-1',
              ownerId: 'user-m7',
              name: 'Spring Store Orders',
              sourceFilename: 'spring.csv',
              currency: 'USD',
              horizonDays: 90,
              dateMin: '2025-01-01',
              dateMax: '2025-11-20',
              status: 'ready',
              customerCount: 42,
              modelRunId: 'csv_job1',
              isDemo: false,
              isEditable: true,
              createdAt: '2025-11-21T10:00:00Z',
            },
          ],
        }),
      ),
    )

    wrapWithProviders(<AppHeader mobileOpen={false} onToggleMobile={vi.fn()} />)

    const trigger = await screen.findByRole('button', { name: /Switch active dataset/ })
    expect(trigger).toHaveTextContent(/Demo: Online Retail II/i)

    await user.click(trigger)
    await user.click(await screen.findByText('Spring Store Orders'))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Switch active dataset/ })).toHaveTextContent(
        /Spring Store Orders/i,
      )
    })
  })

  it('renders UploadValidationReportCard sample preview and warning checkbox', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()

    render(
      <UploadValidationReportCard
        report={{
          verdict: 'warn',
          cleanRows: 45,
          rawRows: 50,
          customerCount: 12,
          checks: [
            {
              key: 'customer_count',
              label: 'Customer count',
              status: 'warn',
              metric: '12',
              message: 'Under 50 customers — treat forecasts gently.',
            },
          ],
          dateSamples: [{ raw: '13/04/2025', parsed: '2025-04-13' }],
          amountSamples: [{ raw: '12,50', parsed: '12.50' }],
        }}
        warningsConfirmed={false}
        onToggleWarningsConfirmed={onConfirm}
      />,
    )

    expect(screen.getByText('Warnings found')).toBeInTheDocument()
    expect(screen.getByText('2025-04-13')).toBeInTheDocument()
    expect(screen.getByText('12.50')).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox'))
    expect(onConfirm).toHaveBeenCalledWith(true)
  })

  it('renders ActionCenterCard priority tabs and switches queues cleanly', async () => {
    const user = userEvent.setup()
    wrapWithProviders(<ActionCenterCard />)

    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument()
    expect(screen.getByText(/now quiet for 42 days/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Likely to buy soon/i }))
    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Export Queue CSV/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Email Tool Export/i })).toBeEnabled()
    expect(screen.getByText('What-If Win-Back Simulator')).toBeInTheDocument()
  })

  it('exports the active action queue and updates the win-back simulation', async () => {
    const user = userEvent.setup()
    wrapWithProviders(<ActionCenterCard />)

    await screen.findByText('Grace Hopper')

    await user.click(screen.getByRole('button', { name: /Email Tool Export/i }))
    expect(await screen.findByRole('button', { name: /Email CSV Ready/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Export Queue CSV/i }))
    expect(await screen.findByRole('button', { name: 'Exported' })).toBeInTheDocument()

    fireEvent.change(screen.getByRole('slider', { name: 'Simulated win-back percentage' }), {
      target: { value: '30' },
    })
    expect(screen.getByText('Win-back rate: 30%')).toBeInTheDocument()
  })

  it('updates and deletes editable dataset in WorkspaceDatasetsCard', async () => {
    const user = userEvent.setup()
    let deletedCalled = false
    let patchedCurrency = ''

    server.use(
      http.get(`${API_BASE_URL}/api/v1/datasets`, () =>
        HttpResponse.json({
          workspaceName: 'Shop Workspace',
          activeDatasetId: 'job-edit-1',
          activeOwnerId: 'user-m7',
          datasets: [
            {
              datasetId: 'job-edit-1',
              ownerId: 'user-m7',
              name: 'Autumn CSV',
              sourceFilename: 'autumn.csv',
              currency: 'GBP',
              horizonDays: 90,
              dateMin: '2025-01-01',
              dateMax: '2025-11-26',
              status: 'ready',
              customerCount: 30,
              modelRunId: 'csv_edit1',
              isDemo: false,
              isEditable: true,
              createdAt: '2025-11-27T10:00:00Z',
            },
          ],
        }),
      ),
      http.patch(`${API_BASE_URL}/api/v1/datasets/:datasetId`, async ({ request }) => {
        const body = (await request.json()) as { currency: string }
        patchedCurrency = body.currency
        return HttpResponse.json({
          datasetId: 'job-edit-1',
          ownerId: 'user-m7',
          name: 'Autumn CSV',
          sourceFilename: 'autumn.csv',
          currency: body.currency,
          horizonDays: 90,
          dateMin: '2025-01-01',
          dateMax: '2025-11-26',
          status: 'ready',
          customerCount: 30,
          modelRunId: 'csv_edit1',
          isDemo: false,
          isEditable: true,
          createdAt: '2025-11-27T10:00:00Z',
        })
      }),
      http.delete(`${API_BASE_URL}/api/v1/datasets/:datasetId`, () => {
        deletedCalled = true
        return new HttpResponse(null, { status: 204 })
      }),
    )

    wrapWithProviders(<WorkspaceDatasetsCard />)

    const currencySelect = await screen.findByLabelText('Currency for Autumn CSV')
    await user.selectOptions(currencySelect, 'USD')
    await user.click(screen.getByRole('button', { name: /Save Dataset Settings/i }))

    expect(await screen.findByText('Dataset settings saved.')).toBeInTheDocument()
    expect(patchedCurrency).toBe('USD')

    await user.click(screen.getByRole('button', { name: /Delete Dataset/i }))
    const confirmDeleteBtn = screen.getByRole('button', { name: /Confirm Delete/i })
    expect(confirmDeleteBtn).toHaveClass('bg-destructive', 'text-destructive-foreground')
    expect(confirmDeleteBtn.className).not.toContain('hover-fine:hover:bg-primary-hover')
    await user.click(confirmDeleteBtn)

    await waitFor(() => {
      expect(deletedCalled).toBe(true)
    })
  })

  it('shows plain-language forecast driver summary and confidence badges on customer profile', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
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

    expect(await screen.findByText('Why this forecast looks like this')).toBeInTheDocument()
    expect(screen.getByText(/Placed 4 orders/i)).toBeInTheDocument()
    expect(screen.getByText('Expected Spend Range (90 Days)')).toBeInTheDocument()
    expect(screen.getByText(/Single-point estimate only/i)).toBeInTheDocument()

    render(
      <ConfidenceQualityBadges
        totalCustomers={18}
        evaluationStatus="fallback_rate_only"
        showRuleBasedNote
      />,
    )
    expect(screen.getByText(/Small dataset \(18 customers/i)).toBeInTheDocument()
    expect(screen.getByText(/Short-history estimate/i)).toBeInTheDocument()
    expect(screen.getByText(/Rule-based segments & risk/i)).toBeInTheDocument()
  })
})
