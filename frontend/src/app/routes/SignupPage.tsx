import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { prefetchRoute } from '@/lib/router/prefetch'
import { GoogleOAuthButton } from '@/features/auth/components/GoogleOAuthButton'
import {
  AuthErrorAlert,
  AuthOrDivider,
  SupabaseSetupNotice,
} from '@/features/auth/components/AuthStatusBanners'
import { PasswordInput } from '@/features/auth/components/PasswordInput'
import { AuthSuccessCard } from '@/features/auth/components/AuthSuccessCard'

export function SignupPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  const { signUp, signInWithGoogle, isConfigured, clearAuthError } = useAuth()
  const navigate = useNavigate()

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
      } else if (session) {
        navigate('/app', { replace: true })
      } else if (user && Array.isArray(user.identities) && user.identities.length === 0) {
        setErrorMsg(
          'An account with this email already exists. Please sign in or reset your password.',
        )
      } else {
        setIsSuccess(true)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isSuccess) {
    return (
      <AuthSuccessCard
        title="Check your email"
        description={
          <>
            We&apos;ve sent a confirmation link to{' '}
            <span className="font-mono text-foreground font-medium">{email}</span>. Open the link in
            your inbox to activate your account.
          </>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
          Create Valora Account
        </h1>
        <p className="text-xs sm:text-[13px] text-foreground-muted">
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="signup-name" className="block text-xs font-medium text-foreground-muted">
            Full name
          </label>
          <Input
            id="signup-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Jane Doe"
            autoComplete="name"
            required
            className="h-10 bg-background border-border"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="signup-email" className="block text-xs font-medium text-foreground-muted">
            Work email
          </label>
          <Input
            id="signup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jane@company.com"
            autoComplete="email"
            required
            className="h-10 bg-background border-border"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signup-password"
            className="block text-xs font-medium text-foreground-muted"
          >
            Password
          </label>
          <PasswordInput
            id="signup-password"
            value={password}
            onChange={setPassword}
            showPassword={showPassword}
            onToggleShowPassword={() => setShowPassword((prev) => !prev)}
            placeholder="Minimum 8 characters"
            autoComplete="new-password"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signup-confirm"
            className="block text-xs font-medium text-foreground-muted"
          >
            Confirm password
          </label>
          <Input
            id="signup-confirm"
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repeat your password"
            autoComplete="new-password"
            required
            className="h-10 bg-background border-border"
          />
        </div>

        <div className="flex items-start gap-2.5 pt-1">
          <input
            id="signup-terms"
            type="checkbox"
            checked={agreeTerms}
            onChange={(e) => setAgreeTerms(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 rounded border-border bg-background text-accent focus:ring-ring cursor-pointer"
          />
          <label
            htmlFor="signup-terms"
            className="text-xs text-foreground-muted leading-relaxed cursor-pointer select-none"
          >
            I agree to the Valora Terms of Service and Privacy Policy.
          </label>
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          disabled={isGoogleLoading}
          className="w-full h-10 text-xs font-medium cursor-pointer mt-1"
        >
          <span>Create Account</span>
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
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
