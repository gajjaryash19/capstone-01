/**
 * Valora Intelligent Route Prefetching Engine
 *
 * Silently prefetches route chunks during idle time or hover interactions.
 */

export const routeLoaders = {
  landing: () => import('@/app/routes/LandingPage'),
  login: () => import('@/app/routes/LoginPage'),
  signup: () => import('@/app/routes/SignupPage'),
  forgotPassword: () => import('@/app/routes/ForgotPasswordPage'),
  resetPassword: () => import('@/app/routes/ResetPasswordPage'),
  appLayout: () => import('@/app/layouts/AppLayout'),
  overview: () => import('@/app/routes/OverviewPage'),
  customers: () => import('@/app/routes/CustomersPage'),
  customerProfile: () => import('@/app/routes/CustomerProfilePage'),
  evaluation: () => import('@/app/routes/EvaluationPage'),
  segments: () => import('@/app/routes/SegmentsPage'),
  predictions: () => import('@/app/routes/PredictionsPage'),
  insights: () => import('@/app/routes/InsightsPage'),
  upload: () => import('@/app/routes/UploadPage'),
  settings: () => import('@/app/routes/SettingsPage'),
} as const

type RouteKey = keyof typeof routeLoaders

const loadedRoutes = new Set<RouteKey>()

export function shouldAvoidPrefetch(): boolean {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as {
    connection?: {
      saveData?: boolean
      effectiveType?: string
    }
  }
  if (nav.connection?.saveData === true) return true
  if (nav.connection?.effectiveType && ['slow-2g', '2g'].includes(nav.connection.effectiveType)) {
    return true
  }
  return false
}

export function prefetchRoute(key: RouteKey): void {
  if (loadedRoutes.has(key) || typeof window === 'undefined') return
  if (shouldAvoidPrefetch()) return

  loadedRoutes.add(key)

  try {
    const loader = routeLoaders[key]
    if (loader) {
      loader()
    }
  } catch {
    // Non-blocking background prefetch
  }
}

export function prefetchWorkspaceRoutes(): void {
  if (typeof window === 'undefined' || shouldAvoidPrefetch()) return

  const schedule = window.requestIdleCallback || ((cb: () => void) => setTimeout(cb, 200))

  schedule(() => {
    prefetchRoute('overview')
    prefetchRoute('customers')
    prefetchRoute('evaluation')
    prefetchRoute('segments')
    prefetchRoute('predictions')
    prefetchRoute('insights')
    prefetchRoute('settings')
  })
}

export function prefetchEntryRoutes(): void {
  if (typeof window === 'undefined' || shouldAvoidPrefetch()) return

  const schedule = window.requestIdleCallback || ((cb: () => void) => setTimeout(cb, 400))

  schedule(() => {
    prefetchRoute('login')
    prefetchRoute('signup')
  })
}
