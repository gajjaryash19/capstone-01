import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, AlertCircle, AlertTriangle, CheckCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { prefetchRoute } from '@/lib/router/prefetch'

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
          Sign in to Valora
        </h1>
        <p className="text-xs sm:text-[13px] text-foreground-muted">
          Access customer lifetime value analytics, predictions, and evaluation metrics.
        </p>
      </div>

      {!isConfigured && (
        <div className="rounded-md border border-warning/35 bg-warning/10 p-3 text-xs text-foreground space-y-1">
          <div className="flex items-center gap-1.5 font-medium text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Supabase Setup Required</span>
          </div>
          <p className="text-[11px] text-foreground-muted leading-relaxed">
            Configure <code className="font-mono text-foreground">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono text-foreground">VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
            <code className="font-mono text-foreground">frontend/.env</code> to enable
            authentication.
          </p>
        </div>
      )}

      {infoMsg && !displayedError && (
        <div
          role="status"
          className="rounded-md border border-accent/35 bg-accent/10 p-3 text-xs text-foreground flex items-start gap-2"
        >
          <CheckCircle className="h-4 w-4 shrink-0 text-accent mt-0.5" />
          <span>{infoMsg}</span>
        </div>
      )}

      {displayedError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
          <span>{displayedError}</span>
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        loading={isGoogleLoading}
        disabled={isSubmitting}
        onClick={handleGoogleSignIn}
        className="w-full h-10 gap-2.5 text-xs font-medium bg-background hover:bg-surface-elevated"
      >
        {!isGoogleLoading && (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
        )}
        <span>Continue with Google</span>
      </Button>

      <div className="relative flex items-center py-0.5">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 shrink font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
          or
        </span>
        <div className="flex-grow border-t border-border" />
      </div>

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
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              autoComplete="current-password"
              required
              className="h-10 pr-10 bg-background border-border"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-foreground-subtle hover:text-foreground transition-colors cursor-pointer rounded-md"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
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
