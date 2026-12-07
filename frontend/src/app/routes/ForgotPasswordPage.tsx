import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowLeft, AlertCircle, CheckCircle, AlertTriangle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { prefetchRoute } from '@/lib/router/prefetch'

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
      <div className="space-y-6 text-center py-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accent/15 text-accent border border-accent/30">
          <CheckCircle className="h-5 w-5" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-medium text-foreground">Check your email</h1>
          <p className="text-xs text-foreground-muted leading-relaxed max-w-sm mx-auto">
            We sent password reset instructions to{' '}
            <span className="font-mono text-foreground font-medium">{email}</span>. Use the link in
            that email to choose a new password.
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

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
          Reset your password
        </h1>
        <p className="text-xs sm:text-[13px] text-foreground-muted">
          Enter your account email and we will send a password recovery link.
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
            <code className="font-mono text-foreground">frontend/.env</code> to trigger recovery
            emails.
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
          <label htmlFor="reset-email" className="block text-xs font-medium text-foreground-muted">
            Account email
          </label>
          <Input
            id="reset-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            autoComplete="email"
            required
            className="h-10 bg-background border-border"
          />
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          className="w-full h-10 text-xs font-medium cursor-pointer mt-1"
        >
          <span>Send reset link</span>
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </form>

      <div className="pt-3 border-t border-border/70 text-center">
        <Link
          to="/login"
          onPointerEnter={() => prefetchRoute('login')}
          className="inline-flex items-center gap-1.5 text-xs text-foreground-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </div>
  )
}

export default ForgotPasswordPage
