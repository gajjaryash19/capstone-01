import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowLeft } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { FieldValidTick } from '@/components/ui/FieldValidTick'
import { isValidEmail } from '@/lib/validation'
import { Input } from '@/components/ui/Input'
import { prefetchRoute } from '@/lib/router/prefetch'
import { AuthErrorAlert, SupabaseSetupNotice } from '@/features/auth/components/AuthStatusBanners'
import { AuthSuccessCard } from '@/features/auth/components/AuthSuccessCard'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { resetPasswordForEmail, isConfigured } = useAuth()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!email.trim()) {
      setErrorMsg('Please enter your email address.')
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await resetPasswordForEmail(email.trim())
      if (error) {
        setErrorMsg(error.message)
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
            We sent password reset instructions to{' '}
            <span className="font-mono text-foreground font-medium">{email}</span>. Use the link in
            that email to choose a new password.
          </>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-[2.15rem] tracking-[-0.04em] leading-tight text-foreground">
          Reset your{' '}
          <span className="whitespace-nowrap">
            password
            <DisplayPeriod className="text-accent" />
          </span>
        </h1>
        <p className="text-sm leading-relaxed text-foreground-muted">
          Enter your account email and we will send a password recovery link.
        </p>
      </div>

      {!isConfigured && <SupabaseSetupNotice actionLabel="trigger recovery emails" />}
      {errorMsg && <AuthErrorAlert message={errorMsg} />}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reset-email" className="block text-xs font-medium text-foreground-muted">
            Account email
          </label>
          <div className="relative">
            <Input
              id="reset-email"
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

        <Button
          type="submit"
          loading={isSubmitting}
          className="group w-full h-12 rounded-full bg-foreground text-background hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground px-6 gap-2.5 justify-center text-sm font-medium cursor-pointer mt-2 transition-colors"
        >
          <span>Send reset link</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 hover-fine:group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
      </form>

      <div className="pt-4 border-t border-border/70 text-center">
        <Link
          to="/login"
          onPointerEnter={() => prefetchRoute('login')}
          className="inline-flex items-center gap-1.5 text-xs text-foreground-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </div>
  )
}

export default ForgotPasswordPage
