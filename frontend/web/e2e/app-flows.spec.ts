import fs from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

interface MockState {
  fullName: string
  hasCompletedUpload: boolean
  uploadedDatasetDeleted?: boolean
  uploadedCurrency?: string
}

function buildMockUser(fullName: string) {
  return {
    id: 'user-e2e-1',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'ada@vyora.example',
    email_confirmed_at: '2026-01-10T10:00:00Z',
    created_at: '2026-01-10T09:00:00Z',
    last_sign_in_at: '2026-02-01T12:00:00Z',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { full_name: fullName, name: fullName },
  }
}

const mockSummary = {
  cutoffDate: '2025-11-26',
  currency: 'GBP',
  totalCustomers: 2,
  historicalRevenue: 450,
  predictedClvTotal: 320,
  averageClv: 160,
  repeatPurchaseRate: 50,
  highValueCount: 1,
  atRiskCount: 0,
  kpis: [
    {
      id: 'historical-revenue',
      title: 'Historical net revenue',
      value: 'GBP 450.00',
      numericValue: 450,
      change: '',
      changeType: 'neutral',
      period: 'through cutoff',
      secondaryContext: 'Observed through 2025-11-26',
      icon: 'revenue',
    },
  ],
  trajectory: [],
  tierDistribution: [],
  segmentHealth: [],
  actionableInsights: [],
  modelMetadata: {
    name: 'RandomForestRegressor',
    version: 'user-csv-v1',
    lastRunTimestamp: '2025-11-27T10:00:00Z',
    trainingCohortSize: 2,
    cutoffDate: '2025-11-26',
    horizonDays: 90,
    evaluationStatus: 'available',
    policyVersion: 'dynamic-csv-v1',
    policyStatus: 'user_uploaded',
    currency: 'GBP',
  },
}

const mockCustomers = [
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
  {
    id: 'CUST-002',
    name: 'Grace Hopper',
    email: 'grace@example.test',
    company: null,
    country: 'United States',
    segment: 'Loyal Customers',
    status: 'active',
    predictedClv: 110,
    historicalRevenue: 150,
    totalOrders: 2,
    averageOrderValue: 75,
    lastPurchaseDate: '2025-10-15',
    joinedDate: '2025-03-05',
    churnRisk: 'moderate',
    churnProbability: 0.34,
  },
]

const mockCustomerDetail = {
  ...mockCustomers[0],
  rfm: {
    frequency: 4,
    recencyDays: 6,
    monetaryValue: 75,
    historicalRevenue: 300,
    snapshotDate: '2025-11-26',
    pActive: 0.88,
  },
  prediction: {
    modelRunId: 'csv_job123_2025-11-26',
    modelVersion: 'user-csv-v1',
    predicted90dRevenue: 210,
    predictedOrders: null,
    confidenceLow: null,
    confidenceHigh: null,
    cutoffDate: '2025-11-26',
    horizonDays: 90,
    generatedAt: '2025-11-27T10:00:00Z',
  },
}

const mockEvaluation = {
  modelRunId: 'csv_job123_2025-11-26',
  modelName: 'RandomForestRegressor',
  version: 'user-csv-v1',
  cutoffDate: '2025-11-26',
  horizonDays: 90,
  dataSourceVersion: 'csv:sample.csv',
  policyVersion: 'dynamic-csv-v1',
  policyStatus: 'user_uploaded',
  currency: 'GBP',
  trainingCohortSize: 2,
  status: 'completed',
  splits: {
    test: [
      {
        metricName: 'RandomForestRegressor.MAE',
        metricValue: 18.4,
        sampleCount: 2,
        isBaseline: false,
      },
      {
        metricName: 'baseline_prev90.MAE',
        metricValue: 24.1,
        sampleCount: 2,
        isBaseline: true,
      },
    ],
  },
  comparison: [
    {
      metric: 'MAE',
      baselineName: 'baseline_prev90',
      baseline: 24.1,
      model: 18.4,
      improvementPct: 23.65,
    },
  ],
  limitations: ['Evaluated on uploaded CSV split only.'],
}

const mockPreview = {
  filename: 'vyora_sample_orders.csv',
  columns: ['customer_id', 'order_date', 'amount', 'country'],
  totalRows: 240,
  sampleRows: [
    {
      customer_id: 'CUST-001',
      order_date: '2025-10-01',
      amount: '149.50',
      country: 'United Kingdom',
    },
  ],
  suggestedMapping: {
    customerId: 'customer_id',
    invoiceDate: 'order_date',
    invoiceId: null,
    amountMode: 'line_total',
    amountColumn: 'amount',
    quantityColumn: null,
    unitPriceColumn: null,
    countryColumn: 'country',
    customerNameColumn: null,
    customerEmailColumn: null,
    segmentColumn: null,
  },
}

const mockCompletedJob = {
  jobId: 'job-e2e-1',
  filename: 'vyora_sample_orders.csv',
  status: 'completed',
  stage: 'completed',
  currency: 'GBP',
  horizonDays: 90,
  rawRows: 240,
  cleanRows: 228,
  customersProcessed: 42,
  modelRunId: 'csv_e2e_2025-11-26',
  cutoffDate: '2025-11-26',
  evaluationMode: 'out_of_time_rf',
  summaryNotes: {
    raw_rows: 240,
    clean_rows: 228,
    dropped_missing_customer: 6,
    dropped_invalid_date: 4,
    dropped_invalid_amount: 2,
    duplicate_rows_removed: 0,
    date_min: '2025-01-01',
    date_max: '2025-11-26',
  },
  errorMessage: null,
  createdAt: '2025-11-27T09:30:00Z',
  completedAt: '2025-11-27T09:30:05Z',
}

async function setupVyoraMocks(page: Page, state: MockState) {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })

  const baseURL = test.info().project.use.baseURL
  if (!baseURL) throw new Error('Playwright baseURL is required for Vyora mocks')
  await page.route(`${baseURL}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname

    if (path === '/env-config.js') {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `globalThis.__VYORA_ENV__ = {
          VITE_API_BASE_URL: ${JSON.stringify(url.origin)},
          VITE_SUPABASE_URL: "https://e2e-mock.supabase.co",
          VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_e2e_public_key_123456",
          PROD: false
        };`,
      })
    }

    if (path === '/health') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok' }),
      })
    }
    if (path === '/api/v1/system') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ app_name: 'Vyora', version: '0.1.0', status: 'ok' }),
      })
    }
    if (path === '/api/v1/datasets' && request.method() === 'GET') {
      const uploadedList =
        state.hasCompletedUpload && !state.uploadedDatasetDeleted
          ? [
              {
                datasetId: 'job-e2e-1',
                ownerId: 'user-e2e-1',
                name: 'Spring Store Orders',
                sourceFilename: 'vyora_sample_orders.csv',
                currency: state.uploadedCurrency ?? 'GBP',
                horizonDays: 90,
                dateMin: '2025-01-01',
                dateMax: '2025-11-26',
                status: 'ready',
                retrainSchedule: 'manual',
                customerCount: 42,
                modelRunId: 'csv_e2e_2025-11-26',
                isDemo: false,
                isEditable: true,
                createdAt: '2025-11-28T09:30:00Z',
              },
            ]
          : []
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workspaceName: 'My Store Workspace',
          activeDatasetId: uploadedList[0]?.datasetId ?? 'demo-uci-retail-v1',
          activeOwnerId: uploadedList[0]?.ownerId ?? 'system',
          datasets: [
            ...uploadedList,
            {
              datasetId: 'demo-uci-retail-v1',
              ownerId: 'system',
              name: 'Demo: Online Retail II (Reference)',
              sourceFilename: 'online_retail_II.xlsx',
              currency: 'GBP',
              horizonDays: 90,
              dateMin: '2009-12-01',
              dateMax: '2011-12-10',
              status: 'ready',
              retrainSchedule: 'manual',
              customerCount: 2,
              modelRunId: 'csv_e2e_2025-11-26',
              isDemo: true,
              isEditable: false,
              createdAt: '2025-11-27T09:30:00Z',
            },
          ],
        }),
      })
    }
    if (path.startsWith('/api/v1/datasets/') && request.method() === 'PATCH') {
      const body = JSON.parse(request.postData() || '{}') as {
        currency?: string
        horizonDays?: number
        name?: string
      }
      if (body.currency) state.uploadedCurrency = body.currency
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          datasetId: 'job-e2e-1',
          ownerId: 'user-e2e-1',
          name: body.name ?? 'Spring Store Orders',
          sourceFilename: 'vyora_sample_orders.csv',
          currency: state.uploadedCurrency ?? 'GBP',
          horizonDays: body.horizonDays ?? 90,
          dateMin: '2025-01-01',
          dateMax: '2025-11-26',
          status: 'ready',
          retrainSchedule: 'manual',
          customerCount: 42,
          modelRunId: 'csv_e2e_2025-11-26',
          isDemo: false,
          isEditable: true,
          createdAt: '2025-11-28T09:30:00Z',
        }),
      })
    }
    if (path.startsWith('/api/v1/datasets/') && request.method() === 'DELETE') {
      state.uploadedDatasetDeleted = true
      return route.fulfill({ status: 204, body: '' })
    }
    if (path === '/api/v1/audit-logs') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ events: [] }),
      })
    }
    if (path === '/api/v1/workspace/members') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ members: [] }),
      })
    }
    if (path === '/api/v1/model/runs') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ runs: [] }),
      })
    }
    if (path === '/api/v1/actions' && request.method() === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          datasetId: 'demo-uci-retail-v1',
          currency: 'GBP',
          cutoffDate: '2025-11-26',
          bestGoingQuiet: [],
          likelyToBuySoon: [],
          sleepingCustomers: [],
        }),
      })
    }
    if (path === '/api/v1/summary') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockSummary),
      })
    }
    if (path === '/api/v1/customers') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: mockCustomers,
          total: mockCustomers.length,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        }),
      })
    }
    if (path.startsWith('/api/v1/customers/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockCustomerDetail),
      })
    }
    if (path === '/api/v1/model/evaluation') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockEvaluation),
      })
    }
    if (path === '/api/v1/uploads' && request.method() === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(state.hasCompletedUpload ? [mockCompletedJob] : []),
      })
    }
    if (path === '/api/v1/uploads/preview' && request.method() === 'POST') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockPreview),
      })
    }
    if (path === '/api/v1/uploads/analyze' && request.method() === 'POST') {
      state.hasCompletedUpload = true
      return route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({ ...mockCompletedJob, status: 'queued', stage: 'queued' }),
      })
    }
    if (path.startsWith('/api/v1/uploads/') && request.method() === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockCompletedJob),
      })
    }

    return route.fallback()
  })

  await page.route('https://e2e-mock.supabase.co/auth/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname

    if (path === '/auth/v1/token' && request.method() === 'POST') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'e2e-access-token',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          refresh_token: 'e2e-refresh-token',
          user: buildMockUser(state.fullName),
        }),
      })
    }

    if (path === '/auth/v1/user' && request.method() === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(buildMockUser(state.fullName)),
      })
    }

    if (path === '/auth/v1/user' && request.method() === 'PUT') {
      const body = request.postDataJSON() as { data?: { full_name?: string } } | null
      if (body?.data?.full_name) {
        state.fullName = body.data.full_name
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(buildMockUser(state.fullName)),
      })
    }

    if (path === '/auth/v1/logout' && request.method() === 'POST') {
      return route.fulfill({ status: 204, body: '' })
    }

    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' })
  })

  return pageErrors
}

test.describe('Vyora E2E core deployment and user flows', () => {
  test('renders landing page, enforces auth redirect guard, and recovers on 404 routes', async ({
    page,
  }) => {
    const pageErrors = await setupVyoraMocks(page, {
      fullName: 'Ada Lovelace',
      hasCompletedUpload: false,
    })

    await page.goto('/')
    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    await expect(page.getByRole('link', { name: 'Sandbox', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Close navigation menu' }).click()

    await page.goto('/app/profile')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('heading', { name: 'Sign in to Vyora' })).toBeVisible()

    await page.goto('/nonexistent-vyora-route')
    await expect(page.getByRole('heading', { name: 'Page Not Found' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Dashboard' })).toBeVisible()

    expect(pageErrors).toEqual([])
  })

  test('completes sign in, sample CSV upload, predictions CSV export, customer drill-down, and consolidated Profile & Settings workflows', async ({
    page,
  }) => {
    const state: MockState = {
      fullName: 'Ada Lovelace',
      hasCompletedUpload: false,
    }
    const pageErrors = await setupVyoraMocks(page, state)

    await page.goto('/login')
    await page.locator('#login-email').fill('ada@vyora.example')
    await page.locator('#login-password').fill('ValidPassword123!')
    await page.getByRole('button', { name: 'Sign In' }).click()

    await expect(page).toHaveURL(/\/app$/)
    await expect(page.getByText('£450.00')).toBeVisible()
    await expect(page.locator('[aria-hidden="true"].fixed.inset-0')).toHaveCount(0)

    // Navigate to Upload CSV and run the built-in sample dataset workflow
    await page.getByRole('link', { name: 'Upload CSV' }).first().click()
    await expect(page).toHaveURL(/\/app\/upload$/)
    await expect(page.getByRole('heading', { name: 'Upload CSV', level: 1 })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'How Vyora works in 3 steps' }).last(),
    ).toBeVisible()
    await page
      .getByRole('button', { name: /Use Sample CSV/i })
      .first()
      .click()
    await expect(page.getByRole('heading', { name: 'Map Columns' }).last()).toBeVisible()
    await expect(page).toHaveURL(/\/app\/upload$/)
    await page.getByRole('button', { name: /Analyze & Train Model/i }).click()
    await expect(page.getByText('Analysis complete', { exact: true }).last()).toBeVisible()
    await expect(page.getByText(/228 kept \(95\.0%\) · 12 dropped of 240/)).toBeVisible()

    // Navigate to Predictions, export formula-safe CSV, and drill into Customer Profile
    await page.getByRole('link', { name: 'Predictions' }).first().click()
    await expect(page).toHaveURL(/\/app\/predictions$/)
    await expect(page.getByRole('heading', { name: 'Predictions' }).last()).toBeVisible()
    const inspectAdaBtn = page
      .getByRole('button', { name: 'Inspect prediction for Ada Lovelace' })
      .last()
    await expect(inspectAdaBtn).toBeVisible()

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page
        .getByRole('button', { name: /Export CSV/i })
        .last()
        .click(),
    ])
    expect(download.suggestedFilename()).toMatch(/^predictions-export-\d{4}-\d{2}-\d{2}\.csv$/)
    const downloadPath = await download.path()
    expect(downloadPath).toBeTruthy()
    if (downloadPath) {
      const csvBody = fs.readFileSync(downloadPath, 'utf-8')
      expect(csvBody).toContain('# Vyora 90-Day Customer Forecast Export')
      expect(csvBody).toContain('"Ada Lovelace"')
    }

    await inspectAdaBtn.click()
    await expect(page).toHaveURL(/\/app\/customers\/CUST-001$/)
    await expect(page.getByText('Simple-rule risk score', { exact: true }).last()).toBeVisible()
    await expect(page.getByRole('link', { name: /Known limitations/i }).last()).toHaveAttribute(
      'href',
      '/app/evaluation#limitations',
    )

    // Verify legacy /app/settings deep-link redirect + session restoration + Profile & Settings actions
    await page.goto('/app/settings')
    await expect(page).toHaveURL(/\/app\/profile$/)
    await expect(page.getByRole('heading', { name: 'Profile & Settings' })).toBeVisible()

    const nameInput = page.getByLabel('Display name')
    await nameInput.fill('Grace Hopper')
    await page.getByRole('button', { name: 'Save name' }).click()
    await expect(page.getByText('Display name updated.', { exact: true })).toBeVisible()

    const lightRadio = page
      .getByRole('radiogroup', { name: 'Theme' })
      .getByRole('radio', { name: /^Light/i })
    await lightRadio.click()
    await expect(lightRadio).toHaveAttribute('aria-checked', 'true')

    const reducedRadio = page
      .getByRole('radiogroup', { name: 'Motion preference' })
      .getByRole('radio', { name: /^Reduced/i })
    await reducedRadio.click()
    await expect(reducedRadio).toHaveAttribute('aria-checked', 'true')

    await page.getByRole('button', { name: 'Hide guide' }).click()
    await expect(page.getByRole('button', { name: 'Show guide' })).toBeVisible()

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login$/)

    expect(pageErrors).toEqual([])
  })

  test('a first mobile tap reaches the lazy sandbox', async ({ page }) => {
    await setupVyoraMocks(page, { fullName: 'Ada Lovelace', hasCompletedUpload: false })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const sandbox = page.locator('#sandbox')
    const button = page.getByRole('button', { name: 'Try Live Sandbox' })
    await expect(button).toBeVisible()
    await expect(sandbox).toHaveCount(0)
    await button.click()
    await expect(sandbox).toBeInViewport()
  })

  test('verifies multi-viewport layout, light/dark themes, keyboard navigation, and reduced-motion modes', async ({
    page,
  }) => {
    const state: MockState = {
      fullName: 'Ada Lovelace',
      hasCompletedUpload: true,
    }
    const pageErrors = await setupVyoraMocks(page, state)
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    // 1. Test dark & light theme, keyboard skip-link & menu Escape, and short laptop (1366x768) scrolling on '/'
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')

    const menuTrigger = page.getByRole('button', { name: 'Open navigation menu' })
    await expect(menuTrigger).toBeVisible()
    await expect(page.locator('[aria-hidden="true"].fixed.inset-0')).toHaveCount(0)

    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()

    await menuTrigger.click()
    await expect(page.getByRole('dialog', { name: 'Site Navigation' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menuTrigger).toBeFocused()

    // Verify theme toggle switches cleanly dark <-> light without errors
    await page
      .getByRole('button', { name: /Switch to Light Mode/i })
      .first()
      .click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page
      .getByRole('button', { name: /Switch to Dark Mode/i })
      .first()
      .click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    const assertFitsViewport = async (label: string) => {
      const fits = await page.evaluate<boolean>(
        'document.documentElement.scrollWidth <= window.innerWidth + 1',
      )
      expect(fits, `${label} exceeded viewport width`).toBe(true)
    }

    // Scroll to #why-vyora at 1366x768 and confirm unclipped visibility + horizontal overflow check
    await page.locator('#why-vyora').scrollIntoViewIfNeeded()
    await expect(page.getByText('High-Return Outlier Account')).toBeVisible()
    await assertFitsViewport('/ at 1366x768')

    // 2. Test mobile 375px + tablet 768px + desktop 1440px + 200% zoom (720px CSS px) with prefers-reduced-motion
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const vp of [
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 720, height: 450 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp)
      for (const route of ['/', '/login', '/nonexistent-vyora-route']) {
        await page.goto(route)
        await assertFitsViewport(`${route} at ${vp.width}x${vp.height}`)
      }
    }

    // 3. Authenticate and verify all workspace routes across 375px mobile & 1440px desktop + data-reduced-motion="true"
    await page.goto('/login')
    await page.locator('#login-email').fill('ada@vyora.example')
    await page.locator('#login-password').fill('ValidPassword123!')
    await page.getByRole('button', { name: 'Sign In' }).click()
    await expect(page).toHaveURL(/\/app$/)

    // Enable in-app Reduced Motion preference on /app/profile and verify html[data-reduced-motion="true"]
    await page.goto('/app/profile')
    await page
      .getByRole('radiogroup', { name: 'Motion preference' })
      .getByRole('radio', { name: /^Reduced/i })
      .click()
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true')

    const workspaceRoutes = [
      '/app',
      '/app/customers',
      '/app/customers/CUST-001',
      '/app/evaluation',
      '/app/segments',
      '/app/predictions',
      '/app/insights',
      '/app/upload',
      '/app/profile',
    ]
    for (const vp of [
      { width: 375, height: 812 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp)
      for (const route of workspaceRoutes) {
        await page.goto(route)
        await assertFitsViewport(`${route} at ${vp.width}px`)
      }
    }

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('cancels a queued upload and retries it from history through completion', async ({
    page,
  }) => {
    const errors = await setupVyoraMocks(page, {
      fullName: 'Ada Lovelace',
      hasCompletedUpload: false,
    })
    const { jobId, filename, createdAt, currency, horizonDays } = mockCompletedJob
    let status = 'queued'
    const actions: string[] = []
    await page.route('**/api/v1/uploads**', async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      if (request.method() === 'POST') {
        actions.push(path)
        if (path === '/api/v1/uploads/' + jobId + '/cancel') status = 'cancelled'
        else if (path === '/api/v1/uploads/' + jobId + '/retry') status = 'processing'
        else return route.fallback()
      }
      if (status === 'processing' && path === '/api/v1/uploads/' + jobId) status = 'completed'
      const job =
        status === 'completed'
          ? mockCompletedJob
          : { jobId, filename, createdAt, currency, horizonDays, status, stage: status }
      return route.fulfill({ json: path === '/api/v1/uploads' ? [job] : job })
    })

    await page.goto('/login')
    await page.locator('#login-email').fill('ada@vyora.example')
    await page.locator('#login-password').fill('ValidPassword123!')
    await page.getByRole('button', { name: 'Sign In' }).click()
    await expect(page).toHaveURL(/\/app$/)
    await page.goto('/app/upload')
    await page.getByRole('button', { name: 'Cancel upload ' + filename }).click()
    await page.getByRole('button', { name: 'Retry upload ' + filename }).click()
    await expect(page.getByText('Analysis complete', { exact: true }).last()).toBeVisible()
    expect(actions).toEqual([
      '/api/v1/uploads/' + jobId + '/cancel',
      '/api/v1/uploads/' + jobId + '/retry',
    ])
    expect(errors).toEqual([])
  })

  test('switches datasets, changes currency, deletes uploaded dataset, and passes axe accessibility checks', async ({
    page,
  }) => {
    const state: MockState = {
      fullName: 'Ada Lovelace',
      hasCompletedUpload: true,
      uploadedDatasetDeleted: false,
      uploadedCurrency: 'GBP',
    }
    const pageErrors = await setupVyoraMocks(page, state)

    await page.goto('/login')
    const loginAxe = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze()
    expect(loginAxe.violations).toEqual([])

    await page.locator('#login-email').fill('ada@vyora.example')
    await page.locator('#login-password').fill('ValidPassword123!')
    await page.getByRole('button', { name: 'Sign In' }).click()
    await expect(page).toHaveURL(/\/app$/)

    // Switch dataset from header dropdown
    const switcher = page.getByRole('button', { name: 'Switch active dataset' })
    await expect(switcher).toBeVisible()
    await switcher.click()
    await page.getByText('Demo: Online Retail II (Reference)').click()

    // Navigate to Profile & Settings to update forecast window and delete uploaded dataset
    await page.goto('/app/profile')
    await expect(page.locator('#workspace-datasets').getByText('Spring Store Orders')).toBeVisible()
    await expect(page.getByLabel('Currency for Spring Store Orders')).toHaveCount(0)

    const horizonInput = page.getByLabel('Forecast horizon days for Spring Store Orders')
    await horizonInput.fill('120')
    await page.getByRole('button', { name: /Save Dataset Settings/i }).click()
    await expect(page.getByText('Dataset settings saved.')).toBeVisible()

    await page.getByRole('button', { name: /Delete Dataset/i }).click()
    await page.getByRole('button', { name: /Confirm Delete/i }).click()
    await expect(page.getByText('Spring Store Orders')).toHaveCount(0)

    const profileAxe = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze()
    expect(profileAxe.violations).toEqual([])
    expect(pageErrors).toEqual([])
  })
})
