import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Scale,
  TrendingUp,
  Layers,
  Sparkles,
  Upload,
  User as UserIcon,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { VyoraLogo } from '@/components/brand/VyoraLogo'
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
  { label: 'Insights', to: '/app/insights', icon: Sparkles },
]

const secondaryNavItems: LineSidebarItem[] = [
  { label: 'Upload CSV', to: '/app/upload', icon: Upload },
  { label: 'Profile', to: '/app/profile', icon: UserIcon },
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
      className={cn(
        'flex h-full flex-col border-r border-border bg-surface transition-[width] duration-[440ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] overflow-hidden select-none',
        isCompact ? 'w-16' : 'w-60',
      )}
    >
      {/* Unified Brand Identity Header — emblem stays anchored at x=32px while wordmark glides */}
      <div className="flex h-14 items-center justify-between border-b border-border overflow-hidden shrink-0">
        <SimpleTooltip content="Vyora Home" side="right" disabled={!isCompact}>
          <NavLink
            to="/"
            onClick={onCloseMobile}
            onPointerEnter={() => prefetchRoute('landing')}
            className="inline-flex h-14 items-center pl-[22px] pr-2 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring rounded-sm hover:opacity-80 transition-opacity shrink-0"
            aria-label="Vyora Home"
          >
            <VyoraLogo variant="symbol" size="sm" />
            <span
              className={cn(
                'font-sans text-sm font-medium uppercase leading-none tracking-[0.28em] text-foreground overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform,margin] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
                isCompact
                  ? 'max-w-0 opacity-0 -translate-x-2 ml-0'
                  : 'max-w-[120px] opacity-100 translate-x-0 ml-2.5',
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
                'rounded-md p-1.5 mr-3 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-[opacity,transform,background-color,color] duration-[300ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0',
                isCompact ? 'opacity-0 scale-90 pointer-events-none' : 'opacity-100 scale-100',
              )}
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </SimpleTooltip>
        )}

        {isMobile && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="rounded-md p-2 min-h-[36px] min-w-[36px] flex items-center justify-center mr-2 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <div
        className={cn(
          'flex-1 overflow-y-auto overflow-x-hidden py-4 transition-[padding] duration-[440ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
          isCompact ? 'px-[13px]' : 'px-4',
        )}
      >
        <div>
          <div
            className={cn(
              'px-1 text-[10px] font-mono uppercase tracking-[0.18em] text-foreground-subtle overflow-hidden whitespace-nowrap transition-[max-height,opacity,margin] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
              isCompact ? 'max-h-0 opacity-0 mb-0' : 'max-h-6 opacity-100 mb-2',
            )}
            aria-hidden={isCompact || undefined}
          >
            Analytics
          </div>
          <LineSidebar
            items={primaryNavItems}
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

        <div
          className={cn(
            'mx-auto border-t border-border/70 transition-[width,opacity,margin] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
            isCompact ? 'w-6 opacity-100 my-3' : 'w-full opacity-0 my-3 pointer-events-none',
          )}
          aria-hidden="true"
        />

        <div>
          <div
            className={cn(
              'px-1 text-[10px] font-mono uppercase tracking-[0.18em] text-foreground-subtle overflow-hidden whitespace-nowrap transition-[max-height,opacity,margin] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
              isCompact ? 'max-h-0 opacity-0 mb-0' : 'max-h-6 opacity-100 mb-2',
            )}
            aria-hidden={isCompact || undefined}
          >
            System
          </div>
          <LineSidebar
            items={secondaryNavItems}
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

      {/* Quiet Workspace Footer — smooth crossfade without vertical jump */}
      <div className="relative border-t border-border h-11 px-4 flex items-center overflow-hidden shrink-0">
        {!isMobile && onToggleCollapse && (
          <div
            className={cn(
              'absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
              isCompact
                ? 'opacity-100 translate-x-0'
                : 'opacity-0 -translate-x-2 pointer-events-none',
            )}
          >
            <SimpleTooltip content="Expand sidebar (Ctrl+B)" side="right" disabled={!isCompact}>
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
                tabIndex={isCompact ? undefined : -1}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </SimpleTooltip>
          </div>
        )}

        <div
          className={cn(
            'w-full flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle whitespace-nowrap transition-[opacity,transform] duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
            isCompact
              ? 'opacity-0 -translate-x-3 pointer-events-none'
              : 'opacity-100 translate-x-0',
          )}
          aria-hidden={isCompact || undefined}
        >
          <span>Live Workspace</span>
          <span className="text-border-strong">/</span>
          <span>90d Horizon</span>
        </div>
      </div>
    </aside>
  )
}

export default AppSidebar
