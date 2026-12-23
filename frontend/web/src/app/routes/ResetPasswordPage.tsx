import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { LoadingState } from '@/components/feedback/LoadingState'
import { prefetchRoute } from '@/lib/router/prefetch'
import { useSmoothNavigate } from '@/experience/SceneTransitionContext'
import { AuthErrorAlert, SupabaseSetupNotice } from '@/features/auth/components/AuthStatusBanners'
import { PasswordInput } from '@/features/auth/components/PasswordInput'
import { AuthSuccessCard } from '@/features/auth/components/AuthSuccessCard'

export function ResetPasswordPage() {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const redirectTimerRef = useRef<number | null>(null)

  const { session, isLoading, authError, clearAuthError, updatePassword, signOut, isConfigured } =
    useAuth()
  const navigate = useNavigate()
  const sceneTransition = useSmoothNavigate()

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
        setIsSuccess(true)
        redirectTimerRef.current = window.setTimeout(() => {
          if (sceneTransition) {
            sceneTransition.smoothNavigate('/login', {
              replace: true,
              beforeNavigate: async () => {
                await signOut()
              },
            })
          } else {
            void signOut().then(() => navigate('/login', { replace: true }))
          }
        }, 1200)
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
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-[2.15rem] tracking-[-0.04em] leading-tight text-foreground">
            Reset link{' '}
            <span className="whitespace-nowrap">
              invalid
              <DisplayPeriod className="text-accent" />
            </span>
          </h1>
          <p className="text-sm leading-relaxed text-foreground-muted">
            {authError ||
              'Your password reset link is invalid or has expired. Please request a new one.'}
          </p>
        </div>
        <div className="space-y-3">
          <Button
            asChild
            className="w-full h-12 rounded-full bg-foreground text-background hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground px-6 text-sm font-medium transition-colors"
          >
            <Link to="/forgot-password" onPointerEnter={() => prefetchRoute('forgotPassword')}>
              Request New Reset Link
            </Link>
          </Button>
          <div className="pt-4 border-t border-border/70 text-center text-xs text-foreground-muted">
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
        <h1 className="font-display text-3xl sm:text-[2.15rem] tracking-[-0.04em] leading-tight text-foreground">
          Set new{' '}
          <span className="whitespace-nowrap">
            password
            <DisplayPeriod className="text-accent" />
          </span>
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
            isValid={newPassword.length >= 8}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reset-confirm-password"
            className="block text-xs font-medium text-foreground-muted"
          >
            Confirm new password
          </label>
          <PasswordInput
            id="reset-confirm-password"
            name="confirmPassword"
            value={confirmPassword}
            onChange={setConfirmPassword}
            showPassword={showConfirmPassword}
            onToggleShowPassword={() => setShowConfirmPassword((prev) => !prev)}
            placeholder="Repeat your password"
            autoComplete="new-password"
            isValid={confirmPassword.length >= 8 && confirmPassword === newPassword}
          />
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          className="group w-full h-12 rounded-full bg-foreground text-background hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground px-6 gap-2.5 justify-center text-sm font-medium cursor-pointer mt-2 transition-colors"
        >
          <span>Save new password</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 hover-fine:group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
      </form>

      <div className="pt-4 border-t border-border/70 text-center text-xs text-foreground-muted">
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
