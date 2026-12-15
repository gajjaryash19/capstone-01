import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui/Input'

interface PasswordInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  showPassword: boolean
  onToggleShowPassword: () => void
  placeholder: string
  autoComplete: 'current-password' | 'new-password'
}

export function PasswordInput({
  id,
  value,
  onChange,
  showPassword,
  onToggleShowPassword,
  placeholder,
  autoComplete,
}: PasswordInputProps) {
  return (
    <div className="relative">
      <Input
        id={id}
        type={showPassword ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
        className="h-12 pr-11 rounded-xl bg-surface/65 border-border-strong/65 focus:bg-surface focus:border-accent transition-colors"
      />
      <button
        type="button"
        onClick={onToggleShowPassword}
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-foreground-muted hover:text-foreground transition-colors cursor-pointer rounded-lg"
      >
        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}
