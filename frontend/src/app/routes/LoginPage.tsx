import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { prefetchRoute } from '@/lib/router/prefetch'
import { GoogleOAuthButton } from '@/features/auth/components/GoogleOAuthButton'
import {
  AuthErrorAlert,
  AuthInfoAlert,
  AuthOrDivider,
  SupabaseSetupNotice,
} from '@/features/auth/components/AuthStatusBanners'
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
  const location = useLocation()

  const state = location.state as {
    from?: { pathname: string; search?: string; hash?: string }
  } | null
  const redirectPath = state?.from
    ? `${state.from.pathname}${state.from.search ?? ''}${state.from.hash ?? ''}`
    : '/app'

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
      } else {
        navigate(redirectPath, { replace: true })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
          Sign in to Vyora
        </h1>
        <p className="text-xs sm:text-[13px] text-foreground-muted">
          Access 90-day net-revenue forecasts, customer cohorts, and baseline evaluation benchmarks.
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-xs font-medium text-foreground-muted">
            Email address
          </label>
          <Input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            autoComplete="email"
            required
            className="h-10 bg-background border-border"
          />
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
              className="text-xs text-foreground-muted hover:text-foreground transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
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
          className="w-full h-10 text-xs font-medium cursor-pointer mt-1"
        >
          <span>Sign In</span>
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </form>

      <div className="pt-3 border-t border-border/70 text-center text-xs text-foreground-muted">
        <span>Don&apos;t have an account? </span>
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
