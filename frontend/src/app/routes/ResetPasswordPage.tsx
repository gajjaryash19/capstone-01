import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { LoadingState } from '@/components/feedback/LoadingState'
import { prefetchRoute } from '@/lib/router/prefetch'
import { AuthErrorAlert, SupabaseSetupNotice } from '@/features/auth/components/AuthStatusBanners'
import { PasswordInput } from '@/features/auth/components/PasswordInput'
import { AuthSuccessCard } from '@/features/auth/components/AuthSuccessCard'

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
    return <LoadingState message="Verifying recovery link…" className="py-10" />
  }

  if (isSuccess) {
    return (
      <AuthSuccessCard
        title="Password Updated"
        description="Your password has been reset successfully. Redirecting you to sign in…"
      />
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
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-[2.15rem] font-semibold tracking-[-0.036em] leading-tight text-foreground">
          Set new password<span className="text-accent">.</span>
        </h1>
        <p className="text-sm leading-relaxed text-foreground-muted">
          Enter your new password below.
        </p>
      </div>

      {!isConfigured && <SupabaseSetupNotice actionLabel="update your password" />}
      {errorMsg && <AuthErrorAlert message={errorMsg} />}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="reset-new-password"
            className="block text-xs font-medium text-foreground-muted"
          >
            New password
          </label>
          <PasswordInput
            id="reset-new-password"
            value={newPassword}
            onChange={setNewPassword}
            showPassword={showPassword}
            onToggleShowPassword={() => setShowPassword((prev) => !prev)}
            placeholder="Minimum 8 characters"
            autoComplete="new-password"
          />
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
            className="h-12 rounded-xl bg-surface/65 border-border-strong/65 focus:bg-surface focus:border-accent transition-colors"
          />
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          className="group w-full h-12 rounded-full bg-foreground text-background hover:bg-accent hover:text-accent-foreground pl-6 pr-2 justify-between text-sm font-medium cursor-pointer mt-2 transition-colors"
        >
          <span>Save new password</span>
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:bg-background group-hover:text-foreground"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Button>
      </form>

      <div className="pt-4 border-t border-border/70 text-center text-xs text-foreground-muted">
        <Link
          to="/login"
          viewTransition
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
