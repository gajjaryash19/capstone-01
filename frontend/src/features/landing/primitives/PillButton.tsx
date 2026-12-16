import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

type Variant = 'primary' | 'secondary'

interface BaseProps {
  variant?: Variant
  children: ReactNode
  className?: string
  showArrow?: boolean
}

type ButtonVariantProps = BaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    to?: never
    href?: never
  }

type LinkVariantProps = BaseProps &
  Omit<LinkProps, 'className' | 'children'> & {
    href?: never
  }

type AnchorVariantProps = BaseProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    to?: never
    href: string
  }

export type PillButtonProps = ButtonVariantProps | LinkVariantProps | AnchorVariantProps

const baseStyles =
  'group inline-flex items-center gap-3 rounded-full font-medium transition-[color,background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50'

const variantStyles: Record<Variant, string> = {
  primary:
    'bg-foreground text-background hover:bg-foreground/90 pl-5 pr-2 py-2 text-sm sm:text-base',
  secondary:
    'border border-border-strong bg-transparent text-foreground hover:bg-surface-hover px-5 py-2.5 text-sm sm:text-base',
}

function PillArrow({ variant }: { variant: Variant }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-150 group-hover:translate-x-0.5',
        variant === 'primary' ? 'bg-primary text-primary-foreground' : 'bg-surface text-foreground',
      )}
    >
      <ArrowRight className="h-4 w-4" />
    </span>
  )
}

export function PillButton(props: PillButtonProps) {
  const {
    variant = 'primary',
    children,
    className,
    showArrow = variant === 'primary',
    ...rest
  } = props
  const classes = cn(baseStyles, variantStyles[variant], className)

  if ('to' in props && props.to !== undefined) {
    const { to, ...linkRest } = rest as Omit<LinkVariantProps, keyof BaseProps>
    return (
      <Link to={to} className={classes} {...linkRest}>
        <span>{children}</span>
        {showArrow && <PillArrow variant={variant} />}
      </Link>
    )
  }

  if ('href' in props && props.href !== undefined) {
    const { href, ...anchorRest } = rest as Omit<AnchorVariantProps, keyof BaseProps>
    return (
      <a href={href} className={classes} {...anchorRest}>
        <span>{children}</span>
        {showArrow && <PillArrow variant={variant} />}
      </a>
    )
  }

  const buttonRest = rest as Omit<ButtonVariantProps, keyof BaseProps>
  return (
    <button type="button" className={classes} {...buttonRest}>
      <span>{children}</span>
      {showArrow && <PillArrow variant={variant} />}
    </button>
  )
}
