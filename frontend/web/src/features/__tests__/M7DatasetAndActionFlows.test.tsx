import { CustomersDirectoryView } from '@/features/customers/components/CustomersDirectoryView'
import { LivePredictionsView } from '@/features/predictions/components/LivePredictionsView'
import { WorkspaceLookupDialog } from '@/components/navigation/WorkspaceLookupDialog'
import { setActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { AppLayout } from '@/app/layouts/AppLayout'
import { LiveOverviewView } from '@/features/clv-overview/components/LiveOverviewView'
import { FloatingScrollIndicator } from '@/components/ui/FloatingScrollIndicator'
import type { User } from '@supabase/supabase-js'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
import {
  mockActionsResponse,
  mockDatasetsResponse,
  mockSummaryResponse,
  mockModelEvaluation,
} from '@/test/msw/handlers'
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

  it('locks the drawer, restores keyboard focus and releases page scroll', async () => {
    const user = userEvent.setup()
    const previous = HTMLElement.prototype.scrollTo
    HTMLElement.prototype.scrollTo = vi.fn()
    try {
      const view = wrapWithProviders(<AppLayout />)
      const trigger = screen.getByLabelText('Open navigation menu')
      await user.click(trigger)
      await waitFor(() => expect(screen.getByLabelText('Close navigation')).toHaveFocus())
      expect(document.body.style.overflow).toBe('hidden')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(trigger).toHaveFocus())
      expect(document.body.style.overflow).toBe('')
      fireEvent.keyDown(window, { ctrlKey: true, key: 'b' })
      expect(screen.getAllByLabelText('Expand sidebar').length).toBeGreaterThan(0)
      view.unmount()
      expect(document.body).not.toHaveClass('overflow-hidden')
    } finally {
      HTMLElement.prototype.scrollTo = previous
    }
  })

  it('renders measured segments and the active run on a populated overview', async () => {
    server.use(
      http.get(API_BASE_URL + '/api/v1/summary', () =>
        HttpResponse.json({
          ...mockSummaryResponse,
          tierDistribution: [
            {
              tier: 'Champions',
              label: 'Champions',
              customerShare: 100,
              revenueShare: 100,
              customerCount: 2,
              totalRevenue: 500,
              avgClv: 250,
            },
          ],
          segmentHealth: [
            {
              id: 'champ',
              name: 'Champions',
              tier: 'Champions',
              customerCount: 2,
              averageSpend: 250,
              retentionRate: 80,
              churnRisk: 'low',
              clvGrowth: null,
              status: 'active',
            },
          ],
        }),
      ),
      http.get(API_BASE_URL + '/api/v1/model/evaluation', () =>
        HttpResponse.json({
          ...mockModelEvaluation,
          splits: { ...mockModelEvaluation.splits, validation: mockModelEvaluation.splits.test },
        }),
      ),
    )
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
    try {
      wrapWithProviders(<LiveOverviewView />)
      expect(await screen.findByText('Current Forecast Setup')).toBeInTheDocument()
      expect(screen.getByRole('table', { name: 'Source segment breakdown' })).toHaveTextContent(
        'Champions',
      )
      const validation = await screen.findByRole(
        'button',
        { name: 'Validation' },
        { timeout: 4000 },
      )
      fireEvent.click(validation)
      expect(validation).toHaveAttribute('aria-pressed', 'true')
      fireEvent.click(screen.getByRole('button', { name: 'Test' }))
      expect(validation).toHaveAttribute('aria-pressed', 'false')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('clamps scroll dragging to the workspace and releases pointer capture', async () => {
    const panel = document.createElement('main')
    Object.defineProperties(panel, { clientHeight: { value: 100 }, scrollHeight: { value: 500 } })
    panel.scrollTo = vi.fn()
    const { container } = render(<FloatingScrollIndicator containerRef={{ current: panel }} />)
    const handle = container.firstElementChild as HTMLElement
    const track = handle.firstElementChild as HTMLElement
    Object.defineProperty(track, 'clientHeight', { value: 200 })
    track.getBoundingClientRect = () => new DOMRect(0, 0, 10, 200)
    handle.setPointerCapture = vi.fn()
    handle.hasPointerCapture = () => true
    handle.releasePointerCapture = vi.fn()
    fireEvent.resize(window)
    panel.scrollTop = 200
    fireEvent.scroll(panel)
    await waitFor(() =>
      expect(track.firstElementChild).toHaveStyle({ transform: 'translate3d(0, 80.0px, 0)' }),
    )
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientY: -10 })
    expect(panel.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 300 })
    expect(panel.scrollTo).toHaveBeenLastCalledWith({ top: 400, behavior: 'instant' })
    fireEvent.pointerUp(handle, { pointerId: 1 })
    expect(handle.releasePointerCapture).toHaveBeenCalledWith(1)
  })

  it('refreshes lookup contacts when the active dataset changes', async () => {
    const close = vi.fn()
    server.use(
      http.get(API_BASE_URL + '/api/v1/customers', ({ request }) => {
        const id = new URL(request.url).searchParams.get('datasetId')
        return HttpResponse.json({ items: [{ id, name: 'Buyer ' + id }] })
      }),
    )
    setActiveDatasetId('spring')
    wrapWithProviders(<WorkspaceLookupDialog open onOpenChange={close} />)
    expect(await screen.findByText('Buyer spring')).toBeInTheDocument()
    act(() => setActiveDatasetId('autumn'))
    expect(await screen.findByText('Buyer autumn')).toBeInTheDocument()
    expect(screen.queryByText('Buyer spring')).not.toBeInTheDocument()
    const input = screen.getByLabelText('Search routes or customer accounts')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(close).toHaveBeenCalledWith(false)
  })

  it('shows the customer directory and exports the current page', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    try {
      wrapWithProviders(<CustomersDirectoryView />)
      expect((await screen.findAllByText('Ada Lovelace')).length).toBeGreaterThan(0)
      fireEvent.click(screen.getByLabelText('Export current customer page to CSV'))
      expect(click).toHaveBeenCalledOnce()
      expect(await screen.findByText(/Exported 2 customer records/)).toBeInTheDocument()
    } finally {
      click.mockRestore()
    }
  })

  it('previews a forecast, clears search and exports measured predictions', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    try {
      wrapWithProviders(<LivePredictionsView />)
      const input = await screen.findByLabelText('Search predicted accounts')
      fireEvent.change(input, { target: { value: 'Ada' } })
      fireEvent.click(screen.getByLabelText('Clear search'))
      expect(input).toHaveValue('')
      fireEvent.click(screen.getByText('Export CSV'))
      expect(click).toHaveBeenCalledOnce()
      fireEvent.click(screen.getByLabelText(/Quick preview Ada/))
      expect(await screen.findByRole('dialog')).toHaveTextContent('Ada Lovelace')
      fireEvent.click(screen.getByLabelText('Close quick inspect'))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    } finally {
      click.mockRestore()
      vi.unstubAllGlobals()
    }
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
    expect(screen.getByRole('button', { name: /Email Tool Export/i })).toBeDisabled()
    expect(screen.getByText('What-If Win-Back Simulator')).toBeInTheDocument()
  })

  it('distinguishes a failed queue request from an empty list and retries', async () => {
    server.use(
      http.get(API_BASE_URL + '/api/v1/actions', () => new HttpResponse(null, { status: 500 }), {
        once: true,
      }),
    )
    wrapWithProviders(<ActionCenterCard />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load contact queues')
    fireEvent.click(screen.getByText('Retry'))
    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument()
  })

  it('exports only distinct usable contacts from the selected campaign queue', async () => {
    const emails = [
      ' buyer+vip@example.test ',
      'BUYER+vip@example.test',
      null,
      '=x@example.test',
      'a..b@example.test',
      'buyer@-shop.test',
      'x@example..test',
      'x@shop.test\nother@shop.test',
    ]
    server.use(
      http.get(API_BASE_URL + '/api/v1/actions', () =>
        HttpResponse.json({
          ...mockActionsResponse,
          bestGoingQuiet: emails.map((email, i) => ({
            ...mockActionsResponse.bestGoingQuiet[0],
            customerId: String(i),
            email,
          })),
        }),
      ),
    )
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    try {
      wrapWithProviders(<ActionCenterCard />)
      await screen.findByText(/1 unique email/)
      fireEvent.click(screen.getByRole('button', { name: 'Email Tool Export' }))
      const link = click.mock.contexts[0]
      if (!(link instanceof HTMLAnchorElement)) throw new Error('Missing campaign download')
      expect(decodeURIComponent(link.href.split(',')[1]).split('\n')).toEqual([
        '"Email Address","Campaign Tag"',
        '"buyer+vip@example.test","vyora_bestGoingQuiet"',
      ])
    } finally {
      click.mockRestore()
    }
  })

  it('exports the active action queue and updates the win-back simulation', async () => {
    const user = userEvent.setup()
    wrapWithProviders(<ActionCenterCard />)

    await screen.findByText('Grace Hopper')

    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await user.click(screen.getByRole('button', { name: /Email Tool Export/i }))
    const link = click.mock.contexts[0]
    if (!(link instanceof HTMLAnchorElement)) throw new Error('Missing CSV download link')
    const csv = decodeURIComponent(link.href.split(',')[1])
    click.mockRestore()
    expect(csv).toMatch(/^"Email Address","Campaign Tag"\n"grace@example.test","vyora_/)
    expect(csv).not.toContain('Grace Hopper')
    expect(await screen.findByRole('button', { name: /Email CSV Ready/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Export Queue CSV/i }))
    expect(await screen.findByRole('button', { name: 'Exported' })).toBeInTheDocument()

    fireEvent.change(screen.getByRole('slider', { name: 'Simulated win-back percentage' }), {
      target: { value: '30' },
    })
    expect(screen.getByText('Win-back rate: 30%')).toBeInTheDocument()
    expect(screen.getByText('+\u00a333.00')).toBeInTheDocument()
  })

  it('keeps shared viewer datasets readable without editing or deletion controls', async () => {
    const item = {
      ...mockDatasetsResponse.datasets[0],
      ownerId: 'another-owner',
      name: 'Shared orders',
      isDemo: false,
      isEditable: false,
    }
    server.use(
      http.get(API_BASE_URL + '/api/v1/datasets', () =>
        HttpResponse.json({ ...mockDatasetsResponse, datasets: [item] }),
      ),
    )
    wrapWithProviders(<WorkspaceDatasetsCard />)
    expect(await screen.findByText('Shared orders')).toBeVisible()
    expect(screen.getByText(/read-only/i)).toBeVisible()
    expect(screen.queryByLabelText('Dataset name for Shared orders')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Currency for Shared orders')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Save Dataset Settings|Delete Dataset/i }),
    ).not.toBeInTheDocument()
  })

  it('preserves the horizon input after a failed save and clears the alert on retry', async () => {
    const user = userEvent.setup()
    const item = {
      ...mockDatasetsResponse.datasets[0],
      name: 'Retry store',
      currency: 'GBP',
      horizonDays: 90,
      isDemo: false,
      isEditable: true,
    }
    const requests: number[] = []
    server.use(
      http.get(API_BASE_URL + '/api/v1/datasets', () =>
        HttpResponse.json({ ...mockDatasetsResponse, datasets: [item] }),
      ),
      http.patch(API_BASE_URL + '/api/v1/datasets/:datasetId', async ({ request }) => {
        const { horizonDays } = (await request.json()) as { horizonDays: number }
        requests.push(horizonDays)
        if (requests.length === 1)
          return HttpResponse.json(
            { error: { code: 'CONFLICT', message: 'Please retry' } },
            { status: 409 },
          )
        return HttpResponse.json({ ...item, horizonDays })
      }),
    )
    wrapWithProviders(<WorkspaceDatasetsCard />)
    expect(screen.queryByLabelText('Currency for Retry store')).not.toBeInTheDocument()
    const input = await screen.findByLabelText('Forecast horizon days for Retry store')
    await user.clear(input)
    await user.type(input, '120')
    const save = screen.getByRole('button', { name: 'Save Dataset Settings' })
    await user.click(save)
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(input).toHaveValue(120)
    expect(screen.queryByText('Dataset settings saved.')).not.toBeInTheDocument()
    await user.click(save)
    expect(await screen.findByText('Dataset settings saved.')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(requests).toEqual([120, 120])
  })

  it('allows shared editors to edit settings without offering owner deletion', async () => {
    server.use(
      http.get(API_BASE_URL + '/api/v1/datasets', () =>
        HttpResponse.json({
          ...mockDatasetsResponse,
          datasets: [
            {
              ...mockDatasetsResponse.datasets[0],
              ownerId: 'another-owner',
              isDemo: false,
              isEditable: true,
            },
          ],
        }),
      ),
    )
    wrapWithProviders(<WorkspaceDatasetsCard />)
    expect(await screen.findByRole('button', { name: 'Save Dataset Settings' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Delete Dataset' })).not.toBeInTheDocument()
    expect(screen.getByText('Only the owner can delete this dataset.')).toBeInTheDocument()
  })

  it('updates and deletes editable dataset in WorkspaceDatasetsCard', async () => {
    const user = userEvent.setup()
    let deletedCalled = false
    let patchedHorizon = 0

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
        const body = (await request.json()) as { horizonDays: number; currency?: string }
        expect(body.currency).toBeUndefined()
        patchedHorizon = body.horizonDays
        return HttpResponse.json({
          datasetId: 'job-edit-1',
          ownerId: 'user-m7',
          name: 'Autumn CSV',
          sourceFilename: 'autumn.csv',
          currency: 'GBP',
          horizonDays: body.horizonDays,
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

    expect(screen.queryByLabelText('Currency for Autumn CSV')).not.toBeInTheDocument()
    const horizonInput = await screen.findByLabelText('Forecast horizon days for Autumn CSV')
    await user.clear(horizonInput)
    await user.type(horizonInput, '120')
    await user.click(screen.getByRole('button', { name: /Save Dataset Settings/i }))

    expect(await screen.findByText('Dataset settings saved.')).toBeInTheDocument()
    expect(patchedHorizon).toBe(120)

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
    expect(screen.getByText('Likely Spend Range (90 Days)')).toBeInTheDocument()
    expect(screen.getByText(/Best guess only/i)).toBeInTheDocument()

    render(
      <ConfidenceQualityBadges
        totalCustomers={18}
        evaluationStatus="fallback_rate_only"
        showRuleBasedNote
      />,
    )
    expect(screen.getByText(/Small list \(18 customers/i)).toBeInTheDocument()
    expect(screen.getByText(/Short date range/i)).toBeInTheDocument()
    expect(screen.getByText(/Simple-rule groups & risk/i)).toBeInTheDocument()
  })
})
