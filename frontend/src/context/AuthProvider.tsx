/**
 * Vyora Authentication Provider
 *
 * Manages Supabase Auth session restoration, server-side user validation,
 * OTP/PKCE/OAuth callback error detection, subscription cleanup,
 * and state synchronization across the platform via authService.
 */

import { useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react'
import type { User, Session, EmailOtpType } from '@supabase/supabase-js'
import { authService } from '@/services/auth'
import { resetActiveDataset } from '@/features/datasets/useActiveDataset'
import { AuthContext, type AuthContextValue } from './AuthContext'

export interface AuthProviderProps {
  children: ReactNode
}

const VALID_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
])

const SUPABASE_STORAGE_KEY = 'vyora_auth_token'
const LEGACY_SUPABASE_STORAGE_KEY = 'valora_auth_token'
const otpVerificationCache = new Map<string, Promise<{ error: Error | null }>>()

function hasPersistedSupabaseToken(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return Boolean(
      window.localStorage.getItem(SUPABASE_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_SUPABASE_STORAGE_KEY),
    )
  } catch {
    return true
  }
}

function shouldDeferInitialAuthBootstrap(isConfigured: boolean): boolean {
  if (!isConfigured || typeof window === 'undefined') return false
  const pathname = window.location.pathname
  if (pathname !== '/' && pathname !== '') return false
  const url = new URL(window.location.href)
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
  const hasAuthParams = Boolean(
    url.searchParams.has('code') ||
    url.searchParams.has('token_hash') ||
    url.searchParams.has('error') ||
    url.searchParams.has('error_description') ||
    hash.has('access_token') ||
    hash.has('error') ||
    hash.has('error_description'),
  )
  return !hasAuthParams && !hasPersistedSupabaseToken()
}

function parseUrlAuthParams() {
  if (typeof window === 'undefined') {
    return {
      errorMessage: null as string | null,
      tokenHash: null as string | null,
      otpType: null as EmailOtpType | null,
      hasAuthErrorParams: false,
      hasTokenHashParams: false,
    }
  }

  const url = new URL(window.location.href)
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''))

  const rawErrorDesc =
    url.searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    url.searchParams.get('error') ||
    hashParams.get('error')

  const tokenHash = url.searchParams.get('token_hash')
  const rawType = url.searchParams.get('type')
  const otpType =
    rawType && VALID_EMAIL_OTP_TYPES.has(rawType as EmailOtpType) ? (rawType as EmailOtpType) : null

  return {
    errorMessage: rawErrorDesc ? rawErrorDesc.replace(/\+/g, ' ') : null,
    tokenHash,
    otpType,
    hasAuthErrorParams: Boolean(
      url.searchParams.has('error') ||
      url.searchParams.has('error_description') ||
      url.searchParams.has('error_code') ||
      hashParams.has('error') ||
      hashParams.has('error_description') ||
      hashParams.has('error_code'),
    ),
    hasTokenHashParams: Boolean(tokenHash && otpType),
  }
}

function cleanUrlAuthParams(cleanError: boolean, cleanTokenHash: boolean) {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  let changed = false

  if (cleanError) {
    for (const key of ['error', 'error_code', 'error_description']) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key)
        changed = true
      }
    }
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''))
    let hashChanged = false
    for (const key of ['error', 'error_code', 'error_description']) {
      if (hashParams.has(key)) {
        hashParams.delete(key)
        hashChanged = true
      }
    }
    if (hashChanged) {
      const remaining = hashParams.toString()
      url.hash = remaining ? `#${remaining}` : ''
      changed = true
    }
  }

  if (cleanTokenHash) {
    for (const key of ['token_hash', 'type']) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key)
        changed = true
      }
    }
  }

  if (changed) {
    window.history.replaceState(window.history.state, '', url.toString())
  }
}

function isInvalidSessionError(error: Error): boolean {
  const errWithMeta = error as Error & { status?: number; code?: string; name?: string }
  if (errWithMeta.name === 'AuthRetryableFetchError') {
    return false
  }
  if (errWithMeta.status === 401 || errWithMeta.status === 403 || errWithMeta.status === 404) {
    return true
  }
  const invalidCodes = new Set([
    'user_not_found',
    'session_not_found',
    'session_expired',
    'bad_jwt',
    'invalid_jwt',
  ])
  return Boolean(errWithMeta.code && invalidCodes.has(errWithMeta.code))
}

export function AuthProvider({ children }: AuthProviderProps) {
  const isConfigured = authService.isConfigured()
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(
    () => isConfigured && !shouldDeferInitialAuthBootstrap(isConfigured),
  )
  const [authEvent, setAuthEvent] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const authGenerationRef = useRef(0)
  const subscribedRef = useRef(false)
  const unsubscribeRef = useRef<() => void>(() => {})

  const clearAuthError = useCallback(() => {
    setAuthError(null)
  }, [])

  const attachAuthListener = useCallback(
    (isMountedCheck: () => boolean) => {
      if (!isConfigured || subscribedRef.current) return
      subscribedRef.current = true
      void authService
        .onAuthStateChange((event, currentSession) => {
          if (!isMountedCheck()) return
          setAuthEvent(event)
          if (event === 'SIGNED_OUT') {
            authGenerationRef.current += 1
            resetActiveDataset()
            setSession(null)
            setUser(null)
            setIsLoading(false)
            return
          }
          if (
            event === 'SIGNED_IN' ||
            event === 'TOKEN_REFRESHED' ||
            event === 'USER_UPDATED' ||
            event === 'PASSWORD_RECOVERY'
          ) {
            setSession(currentSession)
            setUser(currentSession?.user ?? null)
            setAuthError(null)
            setIsLoading(false)
          }
        })
        .then(({ data }) => {
          if (isMountedCheck()) {
            unsubscribeRef.current = data.subscription.unsubscribe
          } else {
            data.subscription.unsubscribe()
          }
        })
        .catch(() => {
          subscribedRef.current = false
        })
    },
    [isConfigured],
  )

  useEffect(() => {
    let isMounted = true
    const mountGeneration = authGenerationRef.current

    if (!isConfigured) {
      return
    }

    // Avoid pulling the 218 KB Supabase client chunk on cold public landing loads when no token exists
    if (shouldDeferInitialAuthBootstrap(isConfigured)) {
      const handleStorage = (e: StorageEvent) => {
        if (e.key === SUPABASE_STORAGE_KEY && e.newValue) {
          attachAuthListener(() => isMounted)
          void authService.getSession().then(({ data }) => {
            if (!isMounted) return
            setSession(data)
            setUser(data?.user ?? null)
          })
        }
      }
      window.addEventListener('storage', handleStorage)
      return () => {
        isMounted = false
        window.removeEventListener('storage', handleStorage)
        unsubscribeRef.current()
        subscribedRef.current = false
      }
    }

    const urlInfo = parseUrlAuthParams()
    attachAuthListener(() => isMounted)

    const restoreAndVerifySession = async () => {
      try {
        // Handle token_hash email confirmation / password recovery callbacks
        if (urlInfo.hasTokenHashParams && urlInfo.tokenHash && urlInfo.otpType) {
          const cacheKey = `${urlInfo.otpType}:${urlInfo.tokenHash}`
          let verifyPromise = otpVerificationCache.get(cacheKey)
          if (!verifyPromise) {
            verifyPromise = authService.verifyOtp(urlInfo.tokenHash, urlInfo.otpType)
            otpVerificationCache.set(cacheKey, verifyPromise)
          }
          const { error: verifyError } = await verifyPromise
          if (!isMounted || authGenerationRef.current !== mountGeneration) return
          if (verifyError) {
            setAuthError(verifyError.message)
          } else if (urlInfo.otpType === 'recovery') {
            setAuthEvent('PASSWORD_RECOVERY')
          }
          cleanUrlAuthParams(false, true)
        }

        const { data: restoredSession, error: sessionError } = await authService.getSession()
        if (!isMounted || authGenerationRef.current !== mountGeneration) return

        if (sessionError) {
          console.error('[Vyora Auth] Session restoration error:', sessionError.message)
        }

        if (urlInfo.errorMessage) {
          setAuthError(urlInfo.errorMessage)
        }
        if (urlInfo.hasAuthErrorParams) {
          cleanUrlAuthParams(true, false)
        }

        if (!restoredSession) {
          setSession(null)
          setUser(null)
          setIsLoading(false)
          return
        }

        // Verify local session against Supabase Auth server so deleted/revoked sessions are evicted
        const { data: verifiedUser, error: userError } = await authService.getUser()
        if (!isMounted || authGenerationRef.current !== mountGeneration) return

        if (userError && isInvalidSessionError(userError)) {
          await authService.signOut('local')
          if (!isMounted || authGenerationRef.current !== mountGeneration) return
          setSession(null)
          setUser(null)
          setIsLoading(false)
          return
        }

        setSession(restoredSession)
        setUser(verifiedUser ?? restoredSession.user ?? null)
        setIsLoading(false)
      } catch (err: unknown) {
        if (!isMounted) return
        console.error('[Vyora Auth] Unexpected session error:', err)
        setIsLoading(false)
      }
    }

    restoreAndVerifySession()

    return () => {
      isMounted = false
      unsubscribeRef.current()
      subscribedRef.current = false
    }
  }, [isConfigured, attachAuthListener])

  const signIn = useCallback(
    async (email: string, password: string) => {
      setAuthError(null)
      attachAuthListener(() => true)
      const { data, error } = await authService.signInWithPassword(email, password)
      if (!error && data?.session) {
        authGenerationRef.current += 1
        setSession(data.session)
        setUser(data.user ?? data.session.user)
        setAuthEvent('SIGNED_IN')
      }
      return { error }
    },
    [attachAuthListener],
  )

  const signInWithGoogle = useCallback(
    async (redirectTo?: string) => {
      setAuthError(null)
      attachAuthListener(() => true)
      const { error } = await authService.signInWithGoogle(redirectTo)
      return { error }
    },
    [attachAuthListener],
  )

  const signUp = useCallback(
    async (email: string, password: string, fullName?: string) => {
      setAuthError(null)
      attachAuthListener(() => true)
      const { data, error } = await authService.signUp(email, password, fullName)
      if (!error && data?.session) {
        authGenerationRef.current += 1
        setSession(data.session)
        setUser(data.user ?? data.session.user)
        setAuthEvent('SIGNED_IN')
      }
      return { error, user: data?.user ?? null, session: data?.session ?? null }
    },
    [attachAuthListener],
  )

  const signOut = useCallback(async () => {
    authGenerationRef.current += 1
    resetActiveDataset()
    const { error } = await authService.signOut()
    setUser(null)
    setSession(null)
    setAuthEvent('SIGNED_OUT')
    setAuthError(null)
    return { error }
  }, [])

  const resetPasswordForEmail = useCallback(async (email: string) => {
    setAuthError(null)
    const { error } = await authService.resetPasswordForEmail(email)
    return { error }
  }, [])

  const updatePassword = useCallback(async (newPassword: string) => {
    setAuthError(null)
    const { error } = await authService.updateUserPassword(newPassword)
    return { error }
  }, [])

  const updateProfileName = useCallback(async (fullName: string) => {
    setAuthError(null)
    const { data, error } = await authService.updateUserProfile(fullName)
    if (!error && data?.user) {
      setUser(data.user)
    }
    return { error }
  }, [])

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      isLoading,
      isConfigured,
      authEvent,
      authError,
      clearAuthError,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      updateProfileName,
    }),
    [
      user,
      session,
      isLoading,
      isConfigured,
      authEvent,
      authError,
      clearAuthError,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      updateProfileName,
    ],
  )

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}
