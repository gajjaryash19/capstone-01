/**
 * Vyora Supabase Client Architecture
 *
 * Centralized, type-safe Supabase client initialization.
 * Validates environment variables via clientEnv and rejects private secret keys.
 * Dynamically loads the Supabase SDK on demand to eliminate unnecessary bundle overhead on initial paint.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { clientEnv } from '@/config/env'

const { supabaseUrl, supabaseClientKey, isSupabaseConfigured } = clientEnv

export const AUTH_STORAGE_KEY = 'vyora_auth_token'
export const LEGACY_AUTH_STORAGE_KEY = 'valora_auth_token'

export { isSupabaseConfigured }

let clientPromise: Promise<SupabaseClient> | null = null

function migrateLegacyAuthStorage() {
  if (typeof window === 'undefined') return
  try {
    const existing = window.localStorage.getItem(AUTH_STORAGE_KEY)
    const legacy = window.localStorage.getItem(LEGACY_AUTH_STORAGE_KEY)
    if (!existing && legacy) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, legacy)
    }
    if (legacy) {
      window.localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

/**
 * Returns the singleton Supabase client instance, loaded asynchronously on demand.
 */
export async function getSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseClientKey) {
    return null
  }
  if (!clientPromise) {
    migrateLegacyAuthStorage()
    clientPromise = import('@supabase/supabase-js')
      .then(({ createClient }) =>
        createClient(supabaseUrl, supabaseClientKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: 'pkce',
            storageKey: AUTH_STORAGE_KEY,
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
