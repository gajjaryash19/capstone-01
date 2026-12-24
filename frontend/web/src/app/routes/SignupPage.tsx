import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
  AuthOrDivider,
  SupabaseSetupNotice,
} from '@/features/auth/components/AuthStatusBanners'
import { PasswordInput } from '@/features/auth/components/PasswordInput'
import { AuthSuccessCard } from '@/features/auth/components/AuthSuccessCard'

function getPasswordStrength(value: string): { score: number; label: string; barClass: string } {
  if (!value) return { score: 0, label: 'Minimum 8 characters', barClass: 'bg-border' }
  let score = 0
  if (value.length >= 8) score += 1
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1
  if (/\d/.test(value)) score += 1
  if (/[^A-Za-z0-9]/.test(value)) score += 1
  if (score <= 1) return { score: 1, label: 'Weak', barClass: 'bg-destructive' }
  if (score === 2) return { score: 2, label: 'Fair', barClass: 'bg-warning' }
  if (score === 3) return { score: 3, label: 'Good', barClass: 'bg-accent' }
  return { score: 4, label: 'Strong', barClass: 'bg-success' }
}

export function SignupPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  const { signUp, signInWithGoogle, isConfigured, clearAuthError } = useAuth()
  const navigate = useNavigate()
  const sceneTransition = useSmoothNavigate()
  const passwordStrength = getPasswordStrength(password)

  useEffect(() => {
    prefetchRoute('appLayout')
    prefetchRoute('overview')
  }, [])

  const handleGoogleSignUp = async () => {
    setErrorMsg(null)
    clearAuthError()
    setIsGoogleLoading(true)
    try {
      const { error } = await signInWithGoogle(`${window.location.origin}/app`)
      if (error) {
        setErrorMsg(error.message)
        setIsGoogleLoading(false)
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google sign up.')
      setIsGoogleLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    clearAuthError()

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.')
      return
    }

    if (!email.trim() || !password) {
      setErrorMsg('Please complete all required fields.')
      return
    }

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.')
      return
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.')
      return
    }

    if (!agreeTerms) {
      setErrorMsg('Please agree to the Terms of Service and Privacy Policy to continue.')
      return
    }

    setIsSubmitting(true)
    try {
      const { error, user, session } = await signUp(email.trim(), password, fullName.trim())

      if (error) {
        setErrorMsg(error.message)
        setIsSubmitting(false)
      } else if (session) {
        if (sceneTransition) {
          sceneTransition.smoothNavigate('/app', { replace: true })
        } else {
          navigate('/app', { replace: true })
        }
      } else if (user && Array.isArray(user.identities) && user.identities.length === 0) {
        setErrorMsg(
          'An account with this email already exists. Please sign in or reset your password.',
        )
        setIsSubmitting(false)
      } else {
        setIsSuccess(true)
        setIsSubmitting(false)
      }
    } catch {
      setIsSubmitting(false)
    }
  }

  if (isSuccess) {
    return (
      <AuthSuccessCard
        title="Check your email"
        description={
          <>
            We’ve sent a confirmation link to{' '}
            <span className="font-mono text-foreground font-medium">{email}</span>. Open the link in
            your inbox to activate your account.
          </>
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl sm:text-[2.15rem] tracking-[-0.04em] leading-tight text-foreground">
          Create your{' '}
          <span className="whitespace-nowrap">
            account
            <DisplayPeriod className="text-accent" />
          </span>
        </h1>
        <p className="text-sm leading-relaxed text-foreground-muted">
          Set up workspace access to inspect customer value and 90-day forecasts.
        </p>
      </div>

      {!isConfigured && <SupabaseSetupNotice actionLabel="enable account registration" />}
      {errorMsg && <AuthErrorAlert message={errorMsg} />}

      <GoogleOAuthButton
        loading={isGoogleLoading}
        disabled={isSubmitting}
        onClick={handleGoogleSignUp}
      />

      <AuthOrDivider />

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1">
          <label htmlFor="signup-name" className="block text-xs font-medium text-foreground-muted">
            Full name
          </label>
          <div className="relative">
            <Input
              id="signup-name"
              name="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full name"
              autoComplete="name"
              required
              className="h-11 pr-10 rounded-xl bg-surface/65 border-border-strong/65 focus:bg-surface focus:border-accent transition-colors"
            />
            <FieldValidTick visible={fullName.trim().length >= 2} />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="signup-email" className="block text-xs font-medium text-foreground-muted">
            Work email
          </label>
          <div className="relative">
            <Input
              id="signup-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              autoComplete="email"
              spellCheck={false}
              required
              className="h-11 pr-10 rounded-xl bg-surface/65 border-border-strong/65 focus:bg-surface focus:border-accent transition-colors"
            />
            <FieldValidTick visible={isValidEmail(email)} />
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="signup-password"
            className="block text-xs font-medium text-foreground-muted"
          >
            Password
          </label>
          <PasswordInput
            id="signup-password"
            name="password"
            value={password}
            onChange={setPassword}
            showPassword={showPassword}
            onToggleShowPassword={() => setShowPassword((prev) => !prev)}
            placeholder="Minimum 8 characters"
            autoComplete="new-password"
            isValid={password.length >= 8}
            className="h-11"
          />
          {password.length > 0 && (
            <div className="pt-1 space-y-1" aria-live="polite">
              <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((segment) => (
                  <span
                    key={segment}
                    className={`h-1 rounded-full transition-colors duration-200 ${
                      segment <= passwordStrength.score ? passwordStrength.barClass : 'bg-border'
                    }`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-xs text-foreground-subtle">
                <span>Password strength</span>
                <span>{passwordStrength.label}</span>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="signup-confirm"
            className="block text-xs font-medium text-foreground-muted"
          >
            Confirm password
          </label>
          <PasswordInput
            id="signup-confirm"
            name="confirmPassword"
            value={confirmPassword}
            onChange={setConfirmPassword}
            showPassword={showConfirmPassword}
            onToggleShowPassword={() => setShowConfirmPassword((prev) => !prev)}
            placeholder="Repeat your password"
            autoComplete="new-password"
            isValid={confirmPassword.length >= 8 && confirmPassword === password}
            className="h-11"
          />
        </div>

        <label
          htmlFor="signup-terms"
          className="flex items-start gap-2.5 pt-0.5 text-xs text-foreground-muted leading-relaxed cursor-pointer select-none"
        >
          <input
            id="signup-terms"
            name="agreeTerms"
            type="checkbox"
            checked={agreeTerms}
            onChange={(e) => setAgreeTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border bg-background text-accent focus-visible:ring-2 focus-visible:ring-ring cursor-pointer shrink-0"
          />
          <span>
            I agree to the Vyora{' '}
            <Link
              to="/terms"
              onPointerEnter={() => prefetchRoute('terms')}
              className="text-foreground font-medium underline underline-offset-4 hover:text-accent transition-colors"
            >
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link
              to="/privacy"
              onPointerEnter={() => prefetchRoute('privacy')}
              className="text-foreground font-medium underline underline-offset-4 hover:text-accent transition-colors"
            >
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        <Button
          type="submit"
          loading={isSubmitting}
          disabled={isGoogleLoading}
          className="group w-full h-11 rounded-full bg-foreground text-background hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground px-6 gap-2.5 justify-center text-sm font-medium cursor-pointer mt-1 transition-colors"
        >
          <span>Create Account</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 hover-fine:group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
      </form>

      <div className="pt-3 border-t border-border/70 text-center text-xs text-foreground-muted">
        <span>Already have an account? </span>
        <Link
          to="/login"
          onPointerEnter={() => prefetchRoute('login')}
          className="text-foreground font-medium hover:text-accent transition-colors underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </div>
    </div>
  )
}

export default SignupPage
