import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, AlertCircle, CheckCircle, AlertTriangle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { LoadingState } from '@/components/feedback/LoadingState'
import { prefetchRoute } from '@/lib/router/prefetch'

export function ResetPasswordPage() {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const redirectTimerRef = useRef<number | null>(null)

  const { session, isLoading, authError, clearAuthError, updatePassword, signOut, isConfigured } =
    useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current)
      }
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    clearAuthError()

    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.')
      return
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await updatePassword(newPassword)
      if (error) {
        setErrorMsg(error.message)
      } else {
        await signOut()
        setIsSuccess(true)
        redirectTimerRef.current = window.setTimeout(() => {
          navigate('/login', { replace: true })
        }, 2500)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return <LoadingState message="Verifying recovery link..." className="py-10" />
  }

  if (isSuccess) {
    return (
      <div className="space-y-6 text-center py-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accent/15 text-accent border border-accent/30">
          <CheckCircle className="h-5 w-5" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-medium text-foreground">Password Updated</h1>
          <p className="text-xs text-foreground-muted leading-relaxed max-w-sm mx-auto">
            Your password has been reset successfully. Redirecting you to sign in...
          </p>
        </div>
        <div className="pt-2">
          <Button asChild variant="outline" className="w-full h-10 text-xs font-medium">
            <Link to="/login" onPointerEnter={() => prefetchRoute('login')}>
              Back to Sign In
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  if (isConfigured && !session) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
            Reset Link Invalid
          </h1>
          <p className="text-xs sm:text-[13px] text-foreground-muted">
            {authError ||
              'Your password reset link is invalid or has expired. Please request a new one.'}
          </p>
        </div>
        <div className="space-y-3">
          <Button asChild className="w-full h-10 text-xs font-medium">
            <Link to="/forgot-password" onPointerEnter={() => prefetchRoute('forgotPassword')}>
              Request New Reset Link
            </Link>
          </Button>
          <div className="pt-3 border-t border-border/70 text-center text-xs text-foreground-muted">
            <Link
              to="/login"
              onPointerEnter={() => prefetchRoute('login')}
              className="text-foreground font-medium hover:text-accent transition-colors underline-offset-4 hover:underline"
            >
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
          Set New Password
        </h1>
        <p className="text-xs sm:text-[13px] text-foreground-muted">
          Enter your new password below.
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
            <code className="font-mono text-foreground">frontend/.env</code> to update your
            password.
          </p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="reset-new-password"
            className="block text-xs font-medium text-foreground-muted"
          >
            New password
          </label>
          <div className="relative">
            <Input
              id="reset-new-password"
              type={showPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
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

        <div className="space-y-1.5">
          <label
            htmlFor="reset-confirm-password"
            className="block text-xs font-medium text-foreground-muted"
          >
            Confirm new password
          </label>
          <Input
            id="reset-confirm-password"
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repeat your password"
            autoComplete="new-password"
            required
            className="h-10 bg-background border-border"
          />
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          className="w-full h-10 text-xs font-medium mt-1"
        >
          <span>Save new password</span>
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </form>

      <div className="pt-3 border-t border-border/70 text-center text-xs text-foreground-muted">
        <Link
          to="/login"
          onPointerEnter={() => prefetchRoute('login')}
          className="text-foreground font-medium hover:text-accent transition-colors underline-offset-4 hover:underline"
        >
          Back to Sign In
        </Link>
      </div>
    </div>
  )
}

export default ResetPasswordPage
