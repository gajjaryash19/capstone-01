/**
 * Valora Supabase Client Architecture
 *
 * Centralized, type-safe Supabase client initialization.
 * Validates environment variables and provides configuration readiness status.
 * Dynamically loads the Supabase SDK on demand to eliminate unnecessary bundle overhead on initial paint.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const rawSupabaseAnonKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

const supabaseUrl = rawSupabaseUrl?.trim()
const supabaseAnonKey = rawSupabaseAnonKey?.trim()

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Checks whether Supabase environment variables are properly configured.
 */
export const isSupabaseConfigured = Boolean(
  isValidHttpUrl(supabaseUrl) &&
  supabaseAnonKey &&
  supabaseAnonKey.length > 10 &&
  !supabaseUrl.includes('your-project-id') &&
  !supabaseAnonKey.includes('your-supabase-anon-key') &&
  !supabaseAnonKey.includes('your-supabase-publishable-key'),
)

let clientPromise: Promise<SupabaseClient> | null = null

/**
 * Returns the singleton Supabase client instance, loaded asynchronously on demand.
 */
export async function getSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    return null
  }
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js')
      .then(({ createClient }) =>
        createClient(supabaseUrl, supabaseAnonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: 'pkce',
            storageKey: 'valora_auth_token',
          },
        }),
      )
      .catch((error) => {
        clientPromise = null
        throw error
      })
  }
  return clientPromise
}
