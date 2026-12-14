import { Link } from 'react-router-dom'
import { Info } from 'lucide-react'
import { prefetchRoute } from '@/lib/router/prefetch'
import { cn } from '@/lib/utils'

interface KnownLimitationsLinkProps {
  className?: string
  label?: string
}

export function KnownLimitationsLink({
  className,
  label = 'Known limitations',
}: KnownLimitationsLinkProps) {
  return (
    <Link
      to="/app/evaluation#limitations"
      onPointerEnter={() => prefetchRoute('evaluation')}
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted hover:text-accent transition-colors',
        className,
      )}
    >
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Link>
  )
}
