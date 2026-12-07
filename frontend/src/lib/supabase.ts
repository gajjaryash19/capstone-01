/**
 * Valora Supabase Client Architecture
 *
 * Centralized, type-safe Supabase client initialization.
 * Validates environment variables via clientEnv and rejects private secret keys.
 * Dynamically loads the Supabase SDK on demand to eliminate unnecessary bundle overhead on initial paint.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { clientEnv } from '@/config/env'

const { supabaseUrl, supabaseClientKey, isSupabaseConfigured } = clientEnv

export { isSupabaseConfigured }

let clientPromise: Promise<SupabaseClient> | null = null

/**
 * Returns the singleton Supabase client instance, loaded asynchronously on demand.
 */
export async function getSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseClientKey) {
    return null
  }
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js')
      .then(({ createClient }) =>
        createClient(supabaseUrl, supabaseClientKey, {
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
