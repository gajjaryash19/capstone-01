import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { FieldValidTick } from '@/components/ui/FieldValidTick'
import { isValidEmail } from '@/lib/validation'
import { Input } from '@/components/ui/Input'
import { prefetchRoute } from '@/lib/router/prefetch'
import { useSmoothNavigate } from '@/experience/SceneTransitionContext'
import { GoogleOAuthButton } from '@/features/auth/components/GoogleOAuthButton'
import {
  AuthErrorAlert,
  AuthInfoAlert,
  AuthOrDivider,
  SupabaseSetupNotice,
} from '@/features/auth/components/AuthStatusBanners'
import { AUTH_PUBLIC_PATHS } from '@/config/constants'
import { PasswordInput } from '@/features/auth/components/PasswordInput'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null
    const url = new URL(window.location.href)
    return url.searchParams.has('code')
      ? 'Email verification completed. Please sign in with your credentials.'
      : null
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  const { signIn, signInWithGoogle, isConfigured, authError, clearAuthError } = useAuth()
  const navigate = useNavigate()
  const sceneTransition = useSmoothNavigate()
  const location = useLocation()

  const state = location.state as {
    from?: { pathname: string; search?: string; hash?: string }
  } | null
  const rawFrom = state?.from
  const isSafeRedirect =
    Boolean(rawFrom?.pathname) &&
    rawFrom!.pathname.startsWith('/') &&
    !rawFrom!.pathname.startsWith('//') &&
    !AUTH_PUBLIC_PATHS.has(rawFrom!.pathname)
  const redirectPath = isSafeRedirect
    ? `${rawFrom!.pathname}${rawFrom!.search ?? ''}${rawFrom!.hash ?? ''}`
    : '/app'

  const prefetchWorkspaceTarget = () => {
    prefetchRoute('appLayout')
    prefetchRoute('overview')
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (url.searchParams.has('code')) {
      url.searchParams.delete('code')
      url.searchParams.delete('sb_flow_id')
      window.history.replaceState(window.history.state, '', url.toString())
    }
  }, [])

  const displayedError = errorMsg || authError

  const handleGoogleSignIn = async () => {
    setErrorMsg(null)
    setInfoMsg(null)
    clearAuthError()
    setIsGoogleLoading(true)
    try {
      const { error } = await signInWithGoogle(`${window.location.origin}${redirectPath}`)
      if (error) {
        setErrorMsg(error.message)
        setIsGoogleLoading(false)
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google sign in.')
      setIsGoogleLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setInfoMsg(null)
    clearAuthError()

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.')
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await signIn(email.trim(), password)
      if (error) {
        setErrorMsg(error.message)
        setIsSubmitting(false)
      } else if (sceneTransition) {
        sceneTransition.smoothNavigate(redirectPath, { replace: true })
      } else {
        navigate(redirectPath, { replace: true })
      }
    } catch {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-[2.15rem] tracking-[-0.04em] leading-tight text-foreground">
          Sign in to{' '}
          <span className="whitespace-nowrap">
            Vyora
            <DisplayPeriod className="text-accent" />
          </span>
        </h1>
        <p className="text-sm leading-relaxed text-foreground-muted">
          Access 90-day sales forecasts, customer groups, and accuracy checks.
        </p>
      </div>

      {!isConfigured && <SupabaseSetupNotice actionLabel="enable authentication" />}
      {infoMsg && !displayedError && <AuthInfoAlert message={infoMsg} />}
      {displayedError && <AuthErrorAlert message={displayedError} />}

      <GoogleOAuthButton
        loading={isGoogleLoading}
        disabled={isSubmitting}
        onClick={handleGoogleSignIn}
      />

      <AuthOrDivider />

      <form onSubmit={handleSubmit} onFocusCapture={prefetchWorkspaceTarget} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-xs font-medium text-foreground-muted">
            Email address
          </label>
          <div className="relative">
            <Input
              id="login-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              autoComplete="email"
              spellCheck={false}
              required
              className="h-12 pr-10 rounded-xl bg-surface/65 border-border-strong/65 focus:bg-surface focus:border-accent transition-colors"
            />
            <FieldValidTick visible={isValidEmail(email)} />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-foreground-muted"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              onPointerEnter={() => prefetchRoute('forgotPassword')}
              className="text-xs text-foreground-muted hover:text-accent transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            name="password"
            value={password}
            onChange={setPassword}
            showPassword={showPassword}
            onToggleShowPassword={() => setShowPassword((prev) => !prev)}
            placeholder="Enter password"
            autoComplete="current-password"
          />
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          disabled={isGoogleLoading}
          className="group w-full h-12 rounded-full bg-foreground text-background hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground px-6 gap-2.5 justify-center text-sm font-medium cursor-pointer mt-2 transition-colors"
        >
          <span>Sign In</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 hover-fine:group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
      </form>

      <div className="pt-4 border-t border-border/70 text-center text-xs text-foreground-muted">
        <span>Don’t have an account? </span>
        <Link
          to="/signup"
          onPointerEnter={() => prefetchRoute('signup')}
          className="text-foreground font-medium hover:text-accent transition-colors underline-offset-4 hover:underline"
        >
          Create account
        </Link>
      </div>
    </div>
  )
}

export default LoginPage
