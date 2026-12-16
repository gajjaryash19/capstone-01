import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/utils'

interface PasswordInputProps {
  id: string
  name?: string
  value: string
  onChange: (value: string) => void
  showPassword: boolean
  onToggleShowPassword: () => void
  placeholder: string
  autoComplete: 'current-password' | 'new-password'
  className?: string
}

export function PasswordInput({
  id,
  name,
  value,
  onChange,
  showPassword,
  onToggleShowPassword,
  placeholder,
  autoComplete,
  className,
}: PasswordInputProps) {
  return (
    <div className="relative">
      <Input
        id={id}
        name={name ?? id}
        type={showPassword ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        spellCheck={false}
        required
        className={cn(
          'h-12 pr-11 rounded-xl bg-surface/65 border-border-strong/65 focus:bg-surface focus:border-accent transition-colors',
          className,
        )}
      />
      <button
        type="button"
        onClick={onToggleShowPassword}
        aria-pressed={showPassword}
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-foreground-muted hover-fine:hover:text-foreground transition-colors cursor-pointer rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        {showPassword ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  )
}
