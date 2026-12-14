import { describe, expect, it } from 'vitest'
import { resolveRuntimeEnvironment, validateClientEnvironment } from '../env'

describe('validateClientEnvironment', () => {
  it('accepts valid HTTPS Supabase and API config and trims trailing slashes', () => {
    const result = validateClientEnvironment({
      VITE_API_BASE_URL: 'https://api.vyora.example///',
      VITE_SUPABASE_URL: 'https://proj.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_valid_public_token_value',
    })

    expect(result.apiBaseUrl).toBe('https://api.vyora.example')
    expect(result.isSupabaseConfigured).toBe(true)
    expect(result.hasExposedSecretKey).toBe(false)
    expect(result.warnings).toEqual([])
  })

  it('rejects private secret or service_role keys and ignores placeholder values', () => {
    const withSecret = validateClientEnvironment({
      VITE_SUPABASE_URL: 'https://proj.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_do_not_expose_this',
    })
    expect(withSecret.hasExposedSecretKey).toBe(true)
    expect(withSecret.isSupabaseConfigured).toBe(false)
    expect(withSecret.warnings[0]).toContain('Forbidden private Supabase key')

    const withServiceRole = validateClientEnvironment({
      VITE_SUPABASE_URL: 'https://proj.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'ey_service_role_token',
    })
    expect(withServiceRole.hasExposedSecretKey).toBe(true)
    expect(withServiceRole.isSupabaseConfigured).toBe(false)

    const withPlaceholders = validateClientEnvironment({
      VITE_API_BASE_URL: 'not-a-url',
      VITE_SUPABASE_URL: 'https://your-project-id.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'your-supabase-anon-key',
    })
    expect(withPlaceholders.apiBaseUrl).toBe('http://localhost:8000')
    expect(withPlaceholders.isSupabaseConfigured).toBe(false)
    expect(withPlaceholders.warnings).toContain(
      'Invalid VITE_API_BASE_URL format; using http://localhost:8000 fallback.',
    )
  })

  it('applies runtime __VYORA_ENV__ overrides and warns when production API URL is missing', () => {
    const prodMissingApi = validateClientEnvironment({
      PROD: true,
      VITE_SUPABASE_URL: 'https://proj.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_valid_public_token_value',
    })
    expect(prodMissingApi.isProduction).toBe(true)
    expect(prodMissingApi.warnings).toContain(
      'VITE_API_BASE_URL is not set in production; using http://localhost:8000 fallback.',
    )

    const globalScope = globalThis as {
      __VYORA_ENV__?: Record<string, string | boolean | undefined>
    }
    globalScope.__VYORA_ENV__ = {
      VITE_API_BASE_URL: 'https://api.vyora.app///',
      PROD: true,
    }
    try {
      const merged = resolveRuntimeEnvironment({ VITE_API_BASE_URL: 'http://localhost:8000' })
      const resolved = validateClientEnvironment(merged)
      expect(resolved.apiBaseUrl).toBe('https://api.vyora.app')
      expect(resolved.isProduction).toBe(true)
      expect(resolved.warnings).toEqual([])
    } finally {
      delete globalScope.__VYORA_ENV__
    }
  })
})
