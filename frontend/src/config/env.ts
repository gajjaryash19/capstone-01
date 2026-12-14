export interface VyoraRuntimeEnv {
  VITE_API_BASE_URL?: string
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_PUBLISHABLE_KEY?: string
  VITE_SUPABASE_ANON_KEY?: string
  PROD?: boolean | string
}

export interface EnvValidationResult {
  apiBaseUrl: string
  supabaseUrl: string | undefined
  supabaseClientKey: string | undefined
  isSupabaseConfigured: boolean
  hasExposedSecretKey: boolean
  isProduction: boolean
  warnings: string[]
}

const DEFAULT_API_BASE_URL = 'http://localhost:8000'

export function resolveRuntimeEnvironment(
  baseEnv: Record<string, string | boolean | undefined> = import.meta.env,
): Record<string, string | boolean | undefined> {
  const runtimeOverrides = (globalThis as { __VYORA_ENV__?: VyoraRuntimeEnv }).__VYORA_ENV__
  if (!runtimeOverrides || typeof runtimeOverrides !== 'object') {
    return baseEnv
  }
  return {
    ...baseEnv,
    ...runtimeOverrides,
  }
}

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return false
  return (
    value.includes('your-project-id') ||
    value.includes('your-supabase-anon-key') ||
    value.includes('your-supabase-publishable-key')
  )
}

function isSecretKeyPattern(value: string | undefined): boolean {
  if (!value) return false
  const lower = value.toLowerCase()
  return lower.startsWith('sb_secret_') || lower.includes('service_role')
}

export function validateClientEnvironment(
  rawEnv: Record<string, string | boolean | undefined> = resolveRuntimeEnvironment(),
): EnvValidationResult {
  const warnings: string[] = []
  const isProduction = rawEnv.PROD === true || rawEnv.PROD === 'true'

  const rawApiUrl =
    typeof rawEnv.VITE_API_BASE_URL === 'string' ? rawEnv.VITE_API_BASE_URL.trim() : ''
  let apiBaseUrl = DEFAULT_API_BASE_URL
  if (rawApiUrl) {
    if (isValidHttpUrl(rawApiUrl)) {
      apiBaseUrl = rawApiUrl.replace(/\/+$/, '')
    } else {
      warnings.push('Invalid VITE_API_BASE_URL format; using http://localhost:8000 fallback.')
    }
  } else if (isProduction) {
    warnings.push(
      'VITE_API_BASE_URL is not set in production; using http://localhost:8000 fallback.',
    )
  }

  const rawSupabaseUrl =
    typeof rawEnv.VITE_SUPABASE_URL === 'string' ? rawEnv.VITE_SUPABASE_URL.trim() : undefined
  const rawClientKey =
    typeof rawEnv.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
      ? rawEnv.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
      : typeof rawEnv.VITE_SUPABASE_ANON_KEY === 'string'
        ? rawEnv.VITE_SUPABASE_ANON_KEY.trim()
        : undefined

  const hasExposedSecretKey = isSecretKeyPattern(rawClientKey)
  if (hasExposedSecretKey) {
    warnings.push(
      'Forbidden private Supabase key detected in client environment; ignoring Supabase client configuration.',
    )
  }

  if (rawSupabaseUrl && !isPlaceholderValue(rawSupabaseUrl) && !isValidHttpUrl(rawSupabaseUrl)) {
    warnings.push('Invalid VITE_SUPABASE_URL; expected an HTTP/HTTPS project URL.')
  }

  const isSupabaseConfigured = Boolean(
    isValidHttpUrl(rawSupabaseUrl) &&
    rawClientKey &&
    rawClientKey.length > 10 &&
    !hasExposedSecretKey &&
    !isPlaceholderValue(rawSupabaseUrl) &&
    !isPlaceholderValue(rawClientKey),
  )

  return {
    apiBaseUrl,
    supabaseUrl: rawSupabaseUrl,
    supabaseClientKey: rawClientKey,
    isSupabaseConfigured,
    hasExposedSecretKey,
    isProduction,
    warnings,
  }
}

export const clientEnv = validateClientEnvironment()
