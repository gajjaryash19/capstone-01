import type { User } from '@supabase/supabase-js'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import { LazyMotion, domAnimation } from 'motion/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeProvider'
import { VyoraLoader } from '@/components/brand/VyoraLoader'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/Dropdown'
import {
  SceneTransitionCurtain,
  type SceneTransitionCurtainHandle,
} from '@/experience/SceneTransitionCurtain'
import { ExperienceShell } from '@/experience/ExperienceShell'
import { SceneCurtainHold, SceneRedirect } from '@/experience/SceneRedirect'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { LandingNav } from '@/features/landing/components/LandingNav'

const mockSignedInAuth: AuthContextValue = {
  user: {
    id: 'user-1',
    email: 'yash@example.test',
    user_metadata: { full_name: 'Yash' },
  } as unknown as User,
  session: null,
  isLoading: false,
  isConfigured: true,
  authEvent: null,
  authError: null,
  clearAuthError: () => undefined,
  signIn: async () => ({ error: null }),
  signInWithGoogle: async () => ({ error: null }),
  signUp: async () => ({ error: null, user: null, session: null }),
  signOut: async () => ({ error: null }),
  resetPasswordForEmail: async () => ({ error: null }),
  updatePassword: async () => ({ error: null }),
  updateProfileName: async () => ({ error: null }),
}

describe('SceneTransitionCurtain, VyoraLoader & Dropdown polish', () => {
  it('does not restart a pending hold timeout after unmount', async () => {
    const ref = createRef<SceneTransitionCurtainHandle>()
    const { unmount } = render(
      <MemoryRouter>
        <SceneTransitionCurtain ref={ref} scene="landing" pathname="/" />
      </MemoryRouter>,
    )
    const timer = vi.spyOn(window, 'setTimeout')
    try {
      act(() => {
        ref.current!.acquireHold('initial')
        ref.current!.releaseHold('initial')
        ref.current!.acquireHold('redirect')
      })
      unmount()
      await act(async () => {})
      expect(timer.mock.calls.some(([, delay]) => delay === 4500)).toBe(false)
    } finally {
      timer.mockRestore()
    }
  })

  it('renders minimal luxury VyoraLoader with bare counter and single brand mark', () => {
    render(<VyoraLoader force />)

    expect(screen.getByText('Vyora')).toBeInTheDocument()
    expect(screen.getByText('00')).toBeInTheDocument()
    expect(screen.queryByText('90D Revenue Engine')).not.toBeInTheDocument()
    expect(screen.queryByText('Loading forecast modules')).not.toBeInTheDocument()
  })

  it('stays unmounted on initial load so VyoraLoader owns first reveal, then reveals minimal veil chrome on scene change', () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

    const { container, rerender } = render(
      <MemoryRouter initialEntries={['/']}>
        <SceneTransitionCurtain scene="landing" pathname="/" />
      </MemoryRouter>,
    )
    expect(screen.queryByText('Opening authentication')).not.toBeInTheDocument()

    rerender(
      <MemoryRouter initialEntries={['/login']}>
        <SceneTransitionCurtain scene="auth" pathname="/login" />
      </MemoryRouter>,
    )
    expect(scrollSpy).toHaveBeenCalled()
    expect(screen.getByText('Vyora')).toBeInTheDocument()
    expect(screen.getByText('Opening authentication')).toBeInTheDocument()
    expect(screen.queryByText('90D Revenue Engine')).not.toBeInTheDocument()
    expect(container.querySelectorAll('.h-1\\/2')).toHaveLength(0)
    expect(container.querySelector('[data-curtain-layer="scrim"]')).toBeInTheDocument()
    expect(container.querySelector('[data-curtain-layer="stage"]')).toBeInTheDocument()

    scrollSpy.mockRestore()
  })

  it('transforms contentLayerRef with depth parallax during transition and restores inline styles cleanly', () => {
    vi.useFakeTimers()
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const contentEl = document.createElement('div')
    const contentLayerRef = { current: contentEl }

    try {
      const { rerender, unmount } = render(
        <MemoryRouter initialEntries={['/']}>
          <SceneTransitionCurtain scene="landing" pathname="/" contentLayerRef={contentLayerRef} />
        </MemoryRouter>,
      )

      rerender(
        <MemoryRouter initialEntries={['/login']}>
          <SceneTransitionCurtain
            scene="auth"
            pathname="/login"
            contentLayerRef={contentLayerRef}
          />
        </MemoryRouter>,
      )

      expect(contentEl.style.willChange).toBe('transform, opacity')
      expect(contentEl.style.transform).toContain('scale(1.018)')

      act(() => {
        vi.advanceTimersByTime(1200)
      })

      expect(contentEl.style.transform).toBe('')
      expect(contentEl.style.transformOrigin).toBe('')
      expect(contentEl.style.opacity).toBe('')
      expect(contentEl.style.willChange).toBe('')

      unmount()
    } finally {
      vi.useRealTimers()
      scrollSpy.mockRestore()
    }
  })

  it('skips fixed-ancestor transforms while scrolled and targets main flow nodes cleanly', () => {
    vi.useFakeTimers()
    const origScrollY = window.scrollY
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true })
    const contentEl = document.createElement('div')
    const mainEl = document.createElement('main')
    contentEl.appendChild(mainEl)
    const contentLayerRef = { current: contentEl }
    const ref = createRef<SceneTransitionCurtainHandle>()

    try {
      const { unmount } = render(
        <MemoryRouter initialEntries={['/']}>
          <SceneTransitionCurtain
            ref={ref}
            scene="landing"
            pathname="/"
            contentLayerRef={contentLayerRef}
          />
        </MemoryRouter>,
      )

      act(() => {
        ref.current!.transitionTo('/login')
      })

      expect(contentEl.style.transform).toBe('')
      expect(mainEl.style.willChange).toBe('transform, opacity')
      expect(mainEl.style.transformOrigin).toContain('50% ')

      unmount()
      expect(mainEl.style.willChange).toBe('')
      expect(mainEl.style.transformOrigin).toBe('')
    } finally {
      Object.defineProperty(window, 'scrollY', { value: origScrollY, configurable: true })
      vi.useRealTimers()
    }
  })

  it('restores contentLayerRef styles if a transition is unmounted mid-reveal', () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const contentEl = document.createElement('div')
    const contentLayerRef = { current: contentEl }

    try {
      const { rerender, unmount } = render(
        <MemoryRouter initialEntries={['/']}>
          <SceneTransitionCurtain scene="landing" pathname="/" contentLayerRef={contentLayerRef} />
        </MemoryRouter>,
      )

      rerender(
        <MemoryRouter initialEntries={['/login']}>
          <SceneTransitionCurtain
            scene="auth"
            pathname="/login"
            contentLayerRef={contentLayerRef}
          />
        </MemoryRouter>,
      )

      expect(contentEl.style.willChange).toBe('transform, opacity')
      unmount()
      expect(contentEl.style.transform).toBe('')
      expect(contentEl.style.opacity).toBe('')
      expect(contentEl.style.willChange).toBe('')
    } finally {
      scrollSpy.mockRestore()
    }
  })

  it('holds and transitions declaratively through SceneRedirect and SceneCurtainHold without snapping', async () => {
    render(
      <MemoryRouter initialEntries={['/app']}>
        <ExperienceShell>
          <SceneCurtainHold message="Authenticating session…" />
          <SceneRedirect to="/login" statusText="Opening authentication" />
        </ExperienceShell>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Vyora')).toBeInTheDocument()
      expect(screen.getByText('Opening authentication')).toBeInTheDocument()
    })
  })

  it('renders floating minimal LandingNav with single architectural Menu drawer and no 3-card stack clutter', () => {
    const { container } = render(
      <LazyMotion features={domAnimation}>
        <ThemeProvider>
          <AuthContext.Provider value={mockSignedInAuth}>
            <MemoryRouter>
              <LandingNav isRevealed />
            </MemoryRouter>
          </AuthContext.Provider>
        </ThemeProvider>
      </LazyMotion>,
    )

    const header = container.querySelector('header')!
    expect(header.textContent).not.toContain('01 / 05')
    // Top-bar Open Workspace pill stays hidden until scrolled past the hero section
    expect(screen.queryByRole('link', { name: 'Open Workspace' })).not.toBeInTheDocument()

    const trigger = screen.getByRole('button', { name: 'Open navigation menu' })
    fireEvent.click(trigger)

    expect(screen.getByRole('link', { name: /Methodology/i })).toHaveAttribute('href', '#why-vyora')
    expect(screen.getByRole('link', { name: /How It Works/i })).toHaveAttribute('href', '#workflow')
    expect(screen.getByRole('link', { name: /Sandbox/i })).toHaveAttribute('href', '#sandbox')
    expect(screen.getByRole('link', { name: /FAQ/i })).toHaveAttribute('href', '#retention')
    expect(screen.getByRole('link', { name: /Profile & Settings/i })).toHaveAttribute(
      'href',
      '/app/profile',
    )
    expect(screen.getByRole('link', { name: /Profile & Settings/i })).toHaveClass('rounded-full')
    expect(screen.getByRole('link', { name: 'Open Workspace' })).toHaveClass('sm:hidden')
    expect(screen.queryByText('Upload Orders CSV')).not.toBeInTheDocument()
  })

  it('uses primary-light surface highlights instead of washed-out accent fills on DropdownMenuItem', () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger asChild>
          <button type="button">Menu</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Homepage</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    )

    const item = screen.getByRole('menuitem', { name: 'Homepage' })
    expect(item.className).toContain('focus:bg-primary-light/85')
    expect(item.className).toContain('data-highlighted:bg-primary-light/85')
    expect(item.className).not.toContain('focus:bg-accent')
  })
})

describe('Landing section animations', () => {
  it('initializes once near the viewport and ignores callbacks after unmount', () => {
    let notify: (visible: boolean) => void = () => {}
    const disconnect = vi.fn()
    const observe = vi.fn()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          notify = (visible) => callback([{ isIntersecting: visible }])
        }
        observe = observe
        disconnect = disconnect
      },
    )
    try {
      const scope = { current: document.createElement('section') }
      const cleanup = vi.fn()
      const start = vi.fn(() => cleanup)
      const view = renderHook(() => useGsapAnimation(start, { scope, respectReducedMotion: false }))
      expect(observe).toHaveBeenCalledWith(scope.current)
      notify(false)
      expect(start).not.toHaveBeenCalled()
      notify(true)
      notify(true)
      expect(start).toHaveBeenCalledOnce()
      expect(disconnect).toHaveBeenCalled()
      view.unmount()
      expect(cleanup).toHaveBeenCalledOnce()
      const next = renderHook(() => useGsapAnimation(start, { scope, respectReducedMotion: false }))
      next.unmount()
      notify(true)
      expect(start).toHaveBeenCalledOnce()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
