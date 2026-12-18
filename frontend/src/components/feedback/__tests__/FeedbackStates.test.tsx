import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  AuthErrorAlert,
  AuthInfoAlert,
  AuthOrDivider,
  SupabaseSetupNotice,
} from '@/features/auth/components/AuthStatusBanners'
import { EmptyState, LiveModuleEmptyState } from '../EmptyState'
import { ErrorState } from '../ErrorState'
import { LoadingState } from '../LoadingState'

describe('feedback and auth states', () => {
  it('renders an error retry action and custom content', async () => {
    const onRetry = vi.fn()
    const view = render(
      <ErrorState title="Network problem" message="Try again later." onRetry={onRetry} />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Network problem')
    expect(screen.getByText('Try again later.')).toBeInTheDocument()
    await view.getByRole('button', { name: /try again/i }).click()
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('renders all loading variants with their accessible status', () => {
    const { rerender } = render(<LoadingState message="Loading dashboard" />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading dashboard')

    rerender(<LoadingState message="Loading branded" branded />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading branded')

    rerender(<LoadingState message="Loading full page" fullPage />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading full page')
  })

  it('renders empty-state actions and the live-data variant', () => {
    render(
      <EmptyState
        title="No customers"
        description="Import a file to begin."
        action={<button type="button">Import CSV</button>}
      />,
    )
    expect(screen.getByText('No customers')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import CSV' })).toBeInTheDocument()

    render(<LiveModuleEmptyState />)
    expect(screen.getByText('No live data connected')).toBeInTheDocument()
  })

  it('exposes the correct semantic roles for authentication notices', () => {
    render(
      <>
        <SupabaseSetupNotice actionLabel="continue" />
        <AuthErrorAlert message="Sign-in failed" />
        <AuthInfoAlert message="Check your inbox" />
        <AuthOrDivider />
      </>,
    )
    expect(screen.getByText('Supabase Setup Required')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Sign-in failed')
    expect(screen.getByRole('status')).toHaveTextContent('Check your inbox')
    expect(screen.getByText('or')).toBeInTheDocument()
  })
})
