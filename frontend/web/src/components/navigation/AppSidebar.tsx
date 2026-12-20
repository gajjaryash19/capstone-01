import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Scale,
  TrendingUp,
  Layers,
  Lightbulb,
  Upload,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { VyoraStaticLogo } from '@/components/brand/VyoraStaticLogo'
import { LineSidebar, type LineSidebarItem } from './LineSidebar'
import { prefetchRoute } from '@/lib/router/prefetch'

interface AppSidebarProps {
  collapsed?: boolean
  onToggleCollapse?: () => void
  onCloseMobile?: () => void
  isMobile?: boolean
}

const primaryNavItems: LineSidebarItem[] = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard },
  { label: 'Customers', to: '/app/customers', icon: Users },
  { label: 'Evaluation', to: '/app/evaluation', icon: Scale },
  { label: 'Predictions', to: '/app/predictions', icon: TrendingUp },
  { label: 'Segments', to: '/app/segments', icon: Layers },
  { label: 'Insights', to: '/app/insights', icon: Lightbulb },
]

const secondaryNavItems: LineSidebarItem[] = [
  { label: 'Upload CSV', to: '/app/upload', icon: Upload },
]

export function AppSidebar({
  collapsed = false,
  onToggleCollapse,
  onCloseMobile,
  isMobile = false,
}: AppSidebarProps) {
  const isCompact = collapsed && !isMobile

  return (
    <aside
      style={{ contain: 'layout style' }}
      className={cn(
        'flex h-full flex-col border-r border-border bg-surface transition-[width] duration-180 ease-[cubic-bezier(0.32,0.72,0,1)] overflow-hidden select-none',
        isCompact ? 'w-16' : 'w-60',
      )}
    >
      {/* Unified Brand Identity Header — emblem stays anchored at x=32px */}
      <div className="flex h-14 items-center justify-between border-b border-border overflow-hidden shrink-0">
        <SimpleTooltip content="Vyora Overview" side="right" disabled={!isCompact}>
          <NavLink
            to="/app"
            onClick={onCloseMobile}
            onPointerEnter={() => prefetchRoute('overview')}
            className={cn(
              'inline-flex h-14 items-center pr-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm hover:opacity-80 transition-opacity duration-150 shrink-0',
              isCompact ? 'pl-5.25' : 'pl-4',
            )}
            aria-label="Vyora Overview"
          >
            <VyoraStaticLogo variant="symbol" size="sm" />
            <span
              className={cn(
                'font-sans text-[13px] font-semibold uppercase leading-none tracking-[0.24em] text-foreground whitespace-nowrap transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
                isCompact
                  ? 'w-0 overflow-hidden opacity-0 -translate-x-1 ml-0'
                  : 'opacity-100 translate-x-0 ml-2.5',
              )}
              aria-hidden={isCompact || undefined}
            >
              Vyora
            </span>
          </NavLink>
        </SimpleTooltip>

        {!isMobile && onToggleCollapse && (
          <SimpleTooltip content="Collapse sidebar (Ctrl+B)">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              aria-hidden={isCompact || undefined}
              tabIndex={isCompact ? -1 : undefined}
              className={cn(
                'rounded-md p-1.5 mr-3 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-[opacity,background-color,color] duration-150 cursor-pointer shrink-0',
                isCompact ? 'opacity-0 pointer-events-none' : 'opacity-100',
              )}
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          </SimpleTooltip>
        )}

        {isMobile && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="rounded-md p-2 min-h-9 min-w-9 flex items-center justify-center mr-2 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <div
        className={cn('flex-1 overflow-y-auto overflow-x-hidden py-4', isCompact ? 'px-3' : 'px-4')}
      >
        <div>
          <div
            className={cn(
              'px-1 text-xs font-medium text-foreground-subtle whitespace-nowrap transition-opacity duration-150',
              isCompact ? 'h-0 overflow-hidden opacity-0 mb-0' : 'opacity-100 mb-2',
            )}
            aria-hidden={isCompact || undefined}
          >
            Analytics
          </div>
          <LineSidebar
            items={primaryNavItems}
            ariaLabel="Analytics navigation"
            startIndex={1}
            isCompact={isCompact}
            isMobile={isMobile}
            showIndex
            showMarker
            proximityRadius={80}
            maxShift={4}
            markerLength={14}
            markerGap={6}
            itemGap={2}
            onItemClick={onCloseMobile}
          />
        </div>

        <div className="my-3 border-t border-border/70" aria-hidden="true" />

        <div>
          <LineSidebar
            items={secondaryNavItems}
            ariaLabel="Data upload navigation"
            startIndex={primaryNavItems.length + 1}
            isCompact={isCompact}
            isMobile={isMobile}
            showIndex
            showMarker
            proximityRadius={80}
            maxShift={4}
            markerLength={14}
            markerGap={6}
            itemGap={2}
            onItemClick={onCloseMobile}
          />
        </div>
      </div>

      {/* Expand Toggle Footer (Shown Only When Sidebar Is Compact) */}
      {!isMobile && onToggleCollapse && isCompact && (
        <div className="flex h-11 shrink-0 items-center justify-center border-t border-border">
          <SimpleTooltip content="Expand sidebar (Ctrl+B)" side="right">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </SimpleTooltip>
        </div>
      )}
    </aside>
  )
}

export default AppSidebar
