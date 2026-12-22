import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import { shouldRenderInitialLoader } from '@/components/brand/loaderState'
import { ProtectedRoute, PublicAuthRoute, AuthCallbackRoute } from './routes/ProtectedRoute'
import { routeLoaders } from '@/lib/router/prefetch'
import { ExperienceShell } from '@/experience/ExperienceShell'
import { SceneCurtainHold, SceneRedirect } from '@/experience/SceneRedirect'

const AuthLayout = lazy(() =>
  import('./layouts/AuthLayout').then((m) => ({ default: m.AuthLayout })),
)

if (
  typeof window !== 'undefined' &&
  (window.location.pathname === '/' || window.location.pathname === '')
) {
  routeLoaders.landing()
} else if (typeof window !== 'undefined' && window.location.pathname === '/login') {
  routeLoaders.authLayout()
  routeLoaders.login()
}

const LandingPage = lazy(() =>
  import('./routes/LandingPage').then((m) => ({ default: m.LandingPage })),
)

const AppLayout = lazy(() => import('./layouts/AppLayout').then((m) => ({ default: m.AppLayout })))
const LoginPage = lazy(() => import('./routes/LoginPage').then((m) => ({ default: m.LoginPage })))
const SignupPage = lazy(() =>
  import('./routes/SignupPage').then((m) => ({ default: m.SignupPage })),
)
const ForgotPasswordPage = lazy(() =>
  import('./routes/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const ResetPasswordPage = lazy(() =>
  import('./routes/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
)

const OverviewPage = lazy(() =>
  import('./routes/OverviewPage').then((m) => ({ default: m.OverviewPage })),
)
const CustomersPage = lazy(() =>
  import('./routes/CustomersPage').then((m) => ({ default: m.CustomersPage })),
)
const CustomerProfilePage = lazy(() =>
  import('./routes/CustomerProfilePage').then((m) => ({ default: m.CustomerProfilePage })),
)
const EvaluationPage = lazy(() =>
  import('./routes/EvaluationPage').then((m) => ({ default: m.EvaluationPage })),
)
const SegmentsPage = lazy(() =>
  import('./routes/SegmentsPage').then((m) => ({ default: m.SegmentsPage })),
)
const PredictionsPage = lazy(() =>
  import('./routes/PredictionsPage').then((m) => ({ default: m.PredictionsPage })),
)
const InsightsPage = lazy(() =>
  import('./routes/InsightsPage').then((m) => ({ default: m.InsightsPage })),
)
const UploadPage = lazy(() =>
  import('./routes/UploadPage').then((m) => ({ default: m.UploadPage })),
)
const ProfilePage = lazy(() =>
  import('./routes/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)
const PrivacyPolicyPage = lazy(() =>
  import('./routes/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
)
const TermsPage = lazy(() => import('./routes/TermsPage').then((m) => ({ default: m.TermsPage })))
const NotFoundPage = lazy(() =>
  import('./routes/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)

function CustomerRedirect() {
  const { customerId } = useParams()
  return <SceneRedirect to={`/app/customers/${customerId}`} replace />
}

function RouterSuspenseFallback() {
  const { pathname, key } = useLocation()
  // A direct mobile visit has no previous scene to cover. Keep the live
  // loading announcement without constructing and animating two panels.
  if (
    key === 'default' &&
    (pathname === '/' || pathname === '/login') &&
    window.matchMedia('(max-width: 768px)').matches
  ) {
    return (
      <div role="status" className="grid min-h-svh place-items-center text-foreground-muted">
        Loading Vyora…
      </div>
    )
  }
  // Let VyoraLoader own the initial landing curtain on '/' without stacking another veil
  if ((pathname === '/' || pathname === '') && shouldRenderInitialLoader()) {
    return null
  }
  return <SceneCurtainHold />
}

export function Router() {
  return (
    <BrowserRouter>
      <ExperienceShell>
        <Suspense fallback={<RouterSuspenseFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />

            {/* Persistent Auth Stage Shell (keeps VyoraDotMark WebGL canvas mounted across auth routes) */}
            <Route element={<AuthLayout />}>
              <Route element={<PublicAuthRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              </Route>
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>
            <Route path="/auth/callback" element={<AuthCallbackRoute />} />

            {/* Protected Vyora Analytics Workspace */}
            <Route element={<ProtectedRoute />}>
              <Route path="/app" element={<AppLayout />}>
                <Route index element={<OverviewPage />} />
                <Route path="overview" element={<Navigate to="/app" replace />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="customers/:customerId" element={<CustomerProfilePage />} />
                <Route path="evaluation" element={<EvaluationPage />} />
                <Route path="segments" element={<SegmentsPage />} />
                <Route path="predictions" element={<PredictionsPage />} />
                <Route path="insights" element={<InsightsPage />} />
                <Route path="actions" element={<Navigate to="/app/insights" replace />} />
                <Route path="upload" element={<UploadPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="settings" element={<Navigate to="/app/profile" replace />} />
              </Route>
            </Route>

            {/* Direct shortcut redirects */}
            <Route path="/overview" element={<SceneRedirect to="/app" replace />} />
            <Route path="/customers" element={<SceneRedirect to="/app/customers" replace />} />
            <Route path="/customers/:customerId" element={<CustomerRedirect />} />
            <Route path="/evaluation" element={<SceneRedirect to="/app/evaluation" replace />} />
            <Route path="/segments" element={<SceneRedirect to="/app/segments" replace />} />
            <Route path="/predictions" element={<SceneRedirect to="/app/predictions" replace />} />
            <Route path="/insights" element={<SceneRedirect to="/app/insights" replace />} />
            <Route path="/actions" element={<SceneRedirect to="/app/insights" replace />} />
            <Route path="/upload" element={<SceneRedirect to="/app/upload" replace />} />
            <Route path="/profile" element={<SceneRedirect to="/app/profile" replace />} />
            <Route path="/settings" element={<SceneRedirect to="/app/profile" replace />} />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </ExperienceShell>
    </BrowserRouter>
  )
}

export default Router
