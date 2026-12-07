export type DataMode = 'api' | 'demo'

export interface EnvValidationResult {
  apiBaseUrl: string
  dataMode: DataMode
  supabaseUrl: string | undefined
  supabaseClientKey: string | undefined
  isSupabaseConfigured: boolean
  hasExposedSecretKey: boolean
  warnings: string[]
}

const DEFAULT_API_BASE_URL = 'http://localhost:8000'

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
  rawEnv: Record<string, string | boolean | undefined> = import.meta.env,
): EnvValidationResult {
  const warnings: string[] = []

  const rawApiUrl =
    typeof rawEnv.VITE_API_BASE_URL === 'string' ? rawEnv.VITE_API_BASE_URL.trim() : ''
  let apiBaseUrl = DEFAULT_API_BASE_URL
  if (rawApiUrl) {
    if (isValidHttpUrl(rawApiUrl)) {
      apiBaseUrl = rawApiUrl.replace(/\/+$/, '')
    } else {
      warnings.push('Invalid VITE_API_BASE_URL format; using http://localhost:8000 fallback.')
    }
  }

  const rawMode =
    typeof rawEnv.VITE_DATA_MODE === 'string' ? rawEnv.VITE_DATA_MODE.trim().toLowerCase() : ''
  let dataMode: DataMode = 'api'
  if (rawMode === 'demo') {
    dataMode = 'demo'
  } else if (rawMode && rawMode !== 'api') {
    warnings.push(`Unsupported VITE_DATA_MODE "${rawMode}"; defaulting to "api".`)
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
    dataMode,
    supabaseUrl: rawSupabaseUrl,
    supabaseClientKey: rawClientKey,
    isSupabaseConfigured,
    hasExposedSecretKey,
    warnings,
  }
}

export const clientEnv = validateClientEnvironment()
