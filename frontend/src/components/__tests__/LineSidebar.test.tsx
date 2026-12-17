import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { LayoutDashboard, Users, Scale } from 'lucide-react'
import { LineSidebar } from '@/components/navigation/LineSidebar'

const ITEMS = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard },
  { label: 'Customers', to: '/app/customers', icon: Users },
  { label: 'Evaluation', to: '/app/evaluation', icon: Scale },
]

describe('LineSidebar', () => {
  it('renders markers and dedicated inter-item ticks without colliding with non-last active items', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/app/customers']}>
        <LineSidebar items={ITEMS} showMarker showIndex startIndex={1} />
      </MemoryRouter>,
    )

    const items = container.querySelectorAll('.vyora-line-sidebar__item')
    expect(items).toHaveLength(3)
    expect(items[1]).toHaveAttribute('data-active', 'true')
    expect(items[0]).toHaveAttribute('data-active', 'false')

    // Inter-item ticks render only between adjacent items cleanly via dedicated spans
    const ticks = container.querySelectorAll('.vyora-line-sidebar__tick')
    expect(ticks).toHaveLength(2)

    expect(screen.getByText('01')).toBeInTheDocument()
    expect(screen.getByText('02')).toBeInTheDocument()
    expect(screen.getByText('03')).toBeInTheDocument()
  })

  it('preserves compact active state and accessible label on every item including non-last rows', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/app']}>
        <LineSidebar items={ITEMS} isCompact showMarker showIndex startIndex={1} />
      </MemoryRouter>,
    )

    const nav = container.querySelector('nav.vyora-line-sidebar--compact')
    expect(nav).toBeInTheDocument()

    const activeItem = container.querySelector('.vyora-line-sidebar__item[data-active="true"]')
    expect(activeItem).toBeInTheDocument()

    const activeLink = activeItem?.querySelector('a.vyora-line-sidebar__link')
    expect(activeLink).toHaveAttribute('aria-current', 'page')
    expect(activeLink).toHaveAttribute('aria-label', 'Overview')
  })
})
