import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeSwitcher } from '@/components/navigation/ThemeToggle'
import { AppTooltipProvider } from '@/components/ui/Tooltip'
import { AuthContext, type AuthContextValue } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeProvider'
import { ProtectedRoute } from '../routes/ProtectedRoute'
import { Providers } from '../providers'

const authState = vi.hoisted(() => ({
  user: { id: 'user-a' } as User | null,
  isLoading: false,
}))

vi.mock('@/context/AuthProvider', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => {
    const value: AuthContextValue = {
      user: authState.user,
      session: null,
      isLoading: authState.isLoading,
      isConfigured: true,
      authEvent: null,
      authError: null,
      clearAuthError: vi.fn(),
      signIn: vi.fn(async () => ({ error: null })),
      signInWithGoogle: vi.fn(async () => ({ error: null })),
      signUp: vi.fn(async () => ({ error: null, user: null, session: null })),
      signOut: vi.fn(async () => ({ error: null })),
      resetPasswordForEmail: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      updateProfileName: vi.fn(async () => ({ error: null })),
    }
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  },
}))

function CacheProbe({
  seedValue,
  onClientReady,
}: {
  seedValue?: string
  onClientReady?: (client: ReturnType<typeof useQueryClient>) => void
}) {
  const queryClient = useQueryClient()
  onClientReady?.(queryClient)
  if (seedValue && queryClient.getQueryData(['analytics', 'summary']) === undefined) {
    queryClient.setQueryData(['analytics', 'summary'], seedValue)
  }
  return <div data-testid="cache-probe">mounted</div>
}

function LoginLocationSpy() {
  const location = useLocation()
  const state = location.state as { from?: { pathname: string } } | null
  return <div data-testid="login-page">from:{state?.from?.pathname ?? 'none'}</div>
}

function makeAuthValue(user: User | null): AuthContextValue {
  return {
    user,
    session: null,
    isLoading: false,
    isConfigured: true,
    authEvent: null,
    authError: null,
    clearAuthError: vi.fn(),
    signIn: vi.fn(async () => ({ error: null })),
    signInWithGoogle: vi.fn(async () => ({ error: null })),
    signUp: vi.fn(async () => ({ error: null, user: null, session: null })),
    signOut: vi.fn(async () => ({ error: null })),
    resetPasswordForEmail: vi.fn(async () => ({ error: null })),
    updatePassword: vi.fn(async () => ({ error: null })),
    updateProfileName: vi.fn(async () => ({ error: null })),
  }
}

describe('Providers auth cache isolation & ProtectedRoute', () => {
  beforeEach(() => {
    authState.user = { id: 'user-a' } as User
    authState.isLoading = false
  })

  it('clears TanStack Query cache on sign-out and direct account switch', async () => {
    const holder: { client: ReturnType<typeof useQueryClient> | null } = { client: null }

    const { rerender } = render(
      <Providers>
        <CacheProbe
          seedValue="user-a-secret-summary"
          onClientReady={(c) => {
            holder.client = c
          }}
        />
      </Providers>,
    )

    expect(holder.client?.getQueryData(['analytics', 'summary'])).toBe('user-a-secret-summary')

    authState.user = null
    rerender(
      <Providers>
        <CacheProbe />
      </Providers>,
    )

    await waitFor(() => {
      expect(holder.client?.getQueryData(['analytics', 'summary'])).toBeUndefined()
    })

    authState.user = { id: 'user-b' } as User
    rerender(
      <Providers>
        <CacheProbe />
      </Providers>,
    )
    await waitFor(() => {
      expect(holder.client?.getQueryData(['analytics', 'summary'])).toBeUndefined()
    })

    holder.client?.setQueryData(['analytics', 'summary'], 'user-b-summary')
    expect(holder.client?.getQueryData(['analytics', 'summary'])).toBe('user-b-summary')

    authState.user = { id: 'user-c' } as User
    rerender(
      <Providers>
        <CacheProbe />
      </Providers>,
    )

    await waitFor(() => {
      expect(holder.client?.getQueryData(['analytics', 'summary'])).toBeUndefined()
    })
  })

  it('redirects unauthenticated users to /login with origin path and renders workspace when authenticated', () => {
    const unauthView = render(
      <MemoryRouter initialEntries={['/app/customers']}>
        <AuthContext.Provider value={makeAuthValue(null)}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/app/customers" element={<div>Protected Customers</div>} />
            </Route>
            <Route path="/login" element={<LoginLocationSpy />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(screen.getByTestId('login-page')).toHaveTextContent('from:/app/customers')
    unauthView.unmount()

    render(
      <MemoryRouter initialEntries={['/app/customers']}>
        <AuthContext.Provider value={makeAuthValue({ id: 'user-a' } as User)}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/app/customers" element={<div>Protected Customers</div>} />
            </Route>
            <Route path="/login" element={<LoginLocationSpy />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(screen.getByText('Protected Customers')).toBeInTheDocument()
  })

  it('crossfades dark/light switches smoothly via View Transitions API and skips under reduced motion', async () => {
    const finished = Promise.resolve()
    const startViewTransitionSpy = vi.fn((cb: () => void) => {
      cb()
      return {
        ready: finished,
        finished,
        updateCallbackDone: finished,
        types: new Set<string>(),
        skipTransition: vi.fn(),
      } as unknown as ViewTransition
    })
    const docWithVT = document as Document & {
      startViewTransition?: Document['startViewTransition']
    }
    const origVT = docWithVT.startViewTransition
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: startViewTransitionSpy,
    })

    window.localStorage.removeItem('vyora-theme')
    document.documentElement.removeAttribute('data-reduced-motion')

    render(
      <ThemeProvider>
        <AppTooltipProvider>
          <ThemeSwitcher />
        </AppTooltipProvider>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Switch to Light Mode/i }))
    expect(startViewTransitionSpy).toHaveBeenCalledTimes(1)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(document.documentElement.classList.contains('theme-view-transition')).toBe(true)

    await waitFor(() => {
      expect(document.documentElement.classList.contains('theme-view-transition')).toBe(false)
    })

    fireEvent.click(screen.getByRole('button', { name: /Switch to Dark Mode/i }))
    expect(startViewTransitionSpy).toHaveBeenCalledTimes(2)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    await waitFor(() => {
      expect(document.documentElement.classList.contains('theme-view-transition')).toBe(false)
    })

    // Under reduced motion, switch snaps instantaneously with zero View Transition calls
    document.documentElement.setAttribute('data-reduced-motion', 'true')
    fireEvent.click(screen.getByRole('button', { name: /Switch to Light Mode/i }))
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(startViewTransitionSpy).toHaveBeenCalledTimes(2)

    document.documentElement.removeAttribute('data-reduced-motion')
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: origVT,
    })
  })
})
