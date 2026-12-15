import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { prefetchRoute } from '@/lib/router/prefetch'

interface AuthSuccessCardProps {
  title: string
  description: ReactNode
}

export function AuthSuccessCard({ title, description }: AuthSuccessCardProps) {
  return (
    <div className="space-y-6 text-center py-4">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accent/15 text-accent border border-accent/30">
        <CheckCircle className="h-5 w-5" />
      </div>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">
          {title}
        </h1>
        <p className="text-xs text-foreground-muted leading-relaxed max-w-sm mx-auto">
          {description}
        </p>
      </div>
      <div className="pt-2">
        <Button asChild variant="outline" className="w-full h-11 rounded-xl text-xs font-medium">
          <Link to="/login" viewTransition onPointerEnter={() => prefetchRoute('login')}>
            Back to Sign In
          </Link>
        </Button>
      </div>
    </div>
  )
}
