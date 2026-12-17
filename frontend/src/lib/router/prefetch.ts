/**
 * Vyora Intelligent Route Prefetching Engine
 *
 * Silently prefetches route chunks during idle time or hover interactions.
 */

export const routeLoaders = {
  landing: () => import('@/app/routes/LandingPage'),
  authLayout: () => import('@/app/layouts/AuthLayout'),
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
  profile: () => import('@/app/routes/ProfilePage'),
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
    prefetchRoute('profile')
  })
}

export function prefetchEntryRoutes(): void {
  if (typeof window === 'undefined' || shouldAvoidPrefetch()) return

  const schedule = window.requestIdleCallback || ((cb: () => void) => setTimeout(cb, 400))

  schedule(() => {
    prefetchRoute('authLayout')
    prefetchRoute('login')
    prefetchRoute('signup')
  })
}

/** Preloads layout and page chunks for a destination path while a curtain transition is covering. */
export async function preloadRouteForPath(pathname: string, timeoutMs = 1400): Promise<void> {
  if (typeof window === 'undefined') return
  const rawClean = pathname.split('?')[0].split('#')[0] || '/'

  const shortcutToApp: Record<string, string> = {
    '/overview': '/app',
    '/customers': '/app/customers',
    '/evaluation': '/app/evaluation',
    '/segments': '/app/segments',
    '/predictions': '/app/predictions',
    '/insights': '/app/insights',
    '/upload': '/app/upload',
    '/profile': '/app/profile',
    '/settings': '/app/profile',
  }
  const clean =
    shortcutToApp[rawClean] ?? (rawClean.startsWith('/customers/') ? `/app${rawClean}` : rawClean)

  const keys: RouteKey[] = []
  if (clean === '/') {
    keys.push('landing')
  } else if (
    clean === '/login' ||
    clean === '/signup' ||
    clean === '/forgot-password' ||
    clean === '/reset-password'
  ) {
    keys.push('authLayout')
    if (clean === '/login') keys.push('login')
    else if (clean === '/signup') keys.push('signup')
    else if (clean === '/forgot-password') keys.push('forgotPassword')
    else keys.push('resetPassword')
  } else if (clean.startsWith('/app')) {
    keys.push('appLayout')
    if (clean === '/app' || clean === '/app/' || clean === '/app/overview') keys.push('overview')
    else if (clean.startsWith('/app/customers/')) keys.push('customerProfile')
    else if (clean === '/app/customers') keys.push('customers')
    else if (clean === '/app/evaluation') keys.push('evaluation')
    else if (clean === '/app/segments') keys.push('segments')
    else if (clean === '/app/predictions') keys.push('predictions')
    else if (clean === '/app/insights') keys.push('insights')
    else if (clean === '/app/upload') keys.push('upload')
    else if (clean === '/app/profile' || clean === '/app/settings') keys.push('profile')
    else keys.push('overview')
  }

  if (keys.length === 0) return

  const tasks = keys.map((k) => {
    loadedRoutes.add(k)
    return routeLoaders[k]()
  })

  await Promise.race([
    Promise.allSettled(tasks),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ])
}
