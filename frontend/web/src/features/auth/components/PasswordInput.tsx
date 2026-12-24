import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { FieldValidTick } from '@/components/ui/FieldValidTick'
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
  isValid?: boolean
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
  isValid = false,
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
          'h-12 rounded-xl bg-surface/65 border-border-strong/65 focus:bg-surface focus:border-accent transition-colors',
          isValid ? 'pr-18' : 'pr-11',
          className,
        )}
      />
      <FieldValidTick visible={isValid} className="right-11" />
      <button
        type="button"
        onClick={onToggleShowPassword}
        aria-pressed={showPassword}
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center text-foreground-muted hover-fine:hover:text-foreground transition-colors cursor-pointer rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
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
