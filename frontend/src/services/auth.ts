/**
 * Vyora Supabase Authentication Service
 *
 * Dedicated service module encapsulating all direct Supabase Auth calls.
 * Provides typed, clean contract between UI forms/context and the Supabase SDK.
 * Dynamically retrieves the Supabase client to avoid loading auth libraries prematurely.
 */

import type { User, Session, AuthResponse, UserResponse, EmailOtpType } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase'

export interface AuthActionResult<T = unknown> {
  data: T | null
  error: Error | null
}

const NOT_CONFIGURED_ERROR = new Error(
  'Supabase is not configured. Please define VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) in frontend/.env.',
)

export const authService = {
  /**
   * Check if Supabase credentials are configured.
   */
  isConfigured(): boolean {
    return isSupabaseConfigured
  },

  /**
   * Restore current active session.
   */
  async getSession(): Promise<AuthActionResult<Session>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: null }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const { data, error } = await supabase.auth.getSession()
    return { data: data.session, error }
  },

  /**
   * Get current authenticated user (validated against Supabase Auth server).
   */
  async getUser(): Promise<AuthActionResult<User>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: null }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const { data, error } = await supabase.auth.getUser()
    return { data: data.user, error }
  },

  /**
   * Verify a token_hash OTP callback (email confirmation or recovery).
   */
  async verifyOtp(
    tokenHash: string,
    type: EmailOtpType,
  ): Promise<AuthActionResult<AuthResponse['data']>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: NOT_CONFIGURED_ERROR }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    })
    return { data, error }
  },

  /**
   * Authenticate with email and password.
   */
  async signInWithPassword(
    email: string,
    password: string,
  ): Promise<AuthActionResult<AuthResponse['data']>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: NOT_CONFIGURED_ERROR }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    return { data, error }
  },

  /**
   * Authenticate with Google OAuth via Supabase.
   */
  async signInWithGoogle(redirectTo?: string): Promise<AuthActionResult<void>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: NOT_CONFIGURED_ERROR }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectTo ?? `${window.location.origin}/app`,
      },
    })
    return { data: null, error }
  },

  /**
   * Register a new user account with email and password.
   */
  async signUp(
    email: string,
    password: string,
    fullName?: string,
  ): Promise<AuthActionResult<AuthResponse['data']>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: NOT_CONFIGURED_ERROR }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    })
    return { data, error }
  },

  /**
   * Sign out the active user session and revoke client tokens.
   * Falls back to local scope if server revocation fails so local storage is always cleared.
   */
  async signOut(scope?: 'global' | 'local' | 'others'): Promise<AuthActionResult<void>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: null }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: null }

    const { error } = await supabase.auth.signOut(scope ? { scope } : undefined)
    if (error && scope !== 'local') {
      await supabase.auth.signOut({ scope: 'local' })
    }
    return { data: null, error }
  },

  /**
   * Dispatch a secure password recovery link to the user's email.
   */
  async resetPasswordForEmail(email: string): Promise<AuthActionResult<void>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: NOT_CONFIGURED_ERROR }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return { data: null, error }
  },

  /**
   * Update the authenticated user's password following recovery callback.
   */
  async updateUserPassword(newPassword: string): Promise<AuthActionResult<UserResponse['data']>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: NOT_CONFIGURED_ERROR }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    })
    return { data, error }
  },

  async updateUserProfile(fullName: string): Promise<AuthActionResult<UserResponse['data']>> {
    if (!isSupabaseConfigured) {
      return { data: null, error: NOT_CONFIGURED_ERROR }
    }
    const supabase = await getSupabase()
    if (!supabase) return { data: null, error: NOT_CONFIGURED_ERROR }
    const trimmedName = fullName.trim()
    const { data, error } = await supabase.auth.updateUser({
      data: {
        full_name: trimmedName,
        name: trimmedName,
      },
    })
    return { data, error }
  },

  /**
   * Subscribe to live authentication state transitions.
   */
  async onAuthStateChange(callback: (event: string, session: Session | null) => void): Promise<{
    data: { subscription: { unsubscribe: () => void } }
  }> {
    if (!isSupabaseConfigured) {
      return {
        data: {
          subscription: {
            unsubscribe: () => {},
          },
        },
      }
    }
    const supabase = await getSupabase()
    if (!supabase) {
      return {
        data: {
          subscription: {
            unsubscribe: () => {},
          },
        },
      }
    }
    return supabase.auth.onAuthStateChange(callback)
  },
}
