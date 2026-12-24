import type { User } from '@supabase/supabase-js'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MotionConfig } from 'motion/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AppHeader } from '@/components/navigation/AppHeader'
import { AuthContext, type AuthContextValue } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeProvider'
import { CsvDropzone } from '@/features/data-upload/components/CsvDropzone'
import { ProfilePage } from '../routes/ProfilePage'

const authValue: AuthContextValue = {
  user: { id: 'user-a', email: 'ada@example.test' } as User,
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

describe('Accessibility and keyboard navigation checks', () => {
  it('supports WAI-ARIA arrow-key cycling across theme and motion radio options in ProfilePage', async () => {
    const user = userEvent.setup()
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <ThemeProvider>
        <MotionConfig reducedMotion="always">
          <AuthContext.Provider value={authValue}>
            <QueryClientProvider client={queryClient}>
              <MemoryRouter>
                <ProfilePage />
              </MemoryRouter>
            </QueryClientProvider>
          </AuthContext.Provider>
        </MotionConfig>
      </ThemeProvider>,
    )

    const themeGroup = screen.getByRole('radiogroup', { name: 'Theme' })
    const themeRadios = within(themeGroup).getAllByRole('radio')
    expect(themeRadios).toHaveLength(3)
    themeRadios[0].focus()

    await user.keyboard('{ArrowRight}')
    expect(themeRadios[1]).toHaveAttribute('aria-checked', 'true')
    expect(themeRadios[1]).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    expect(themeRadios[0]).toHaveAttribute('aria-checked', 'true')
    expect(themeRadios[0]).toHaveFocus()

    const motionGroup = screen.getByRole('radiogroup', { name: 'Motion preference' })
    const motionRadios = within(motionGroup).getAllByRole('radio')
    expect(motionRadios).toHaveLength(3)
    motionRadios[0].focus()

    await user.keyboard('{ArrowRight}')
    expect(motionRadios[1]).toHaveAttribute('aria-checked', 'true')
    expect(motionRadios[1]).toHaveFocus()
  })

  it('exposes accessible labels on CsvDropzone file input and AppHeader mobile status controls', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <ThemeProvider>
        <AuthContext.Provider value={authValue}>
          <QueryClientProvider client={queryClient}>
            <MemoryRouter>
              <AppHeader mobileOpen={false} onToggleMobile={vi.fn()} />
              <CsvDropzone
                disabled={false}
                isLoading={false}
                loadedFilename={null}
                errorMsg={null}
                onSelectFile={vi.fn()}
              />
            </MemoryRouter>
          </QueryClientProvider>
        </AuthContext.Provider>
      </ThemeProvider>,
    )

    expect(screen.getByLabelText('Upload CSV or TSV file')).toBeInTheDocument()
    const navBtn = screen.getByRole('button', { name: 'Open navigation menu' })
    expect(navBtn).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Open workspace lookup' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Account menu for/i })).toHaveAccessibleDescription(
      'Account menu',
    )
  })
})
