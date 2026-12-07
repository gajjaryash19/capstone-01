import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Scale,
  TrendingUp,
  Layers,
  Sparkles,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { DATA_MODE } from '@/config/constants'
import { SimpleTooltip } from '@/components/ui/Tooltip'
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
  { label: 'Settings', to: '/app/settings', icon: Settings },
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
        'flex h-full flex-col border-r border-border bg-surface transition-[width] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] select-none',
        isCompact ? 'w-16' : 'w-60',
      )}
    >
      {/* Pure Typographic Wordmark Header (matching homepage identity) */}
      <div
        className={cn(
          'flex h-14 items-center border-b border-border',
          isCompact ? 'justify-center px-0' : 'justify-between px-5',
        )}
      >
        {isCompact ? (
          <SimpleTooltip content="Valora Home" side="right">
            <NavLink
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="flex h-8 w-8 items-center justify-center font-mono text-[11px] font-medium tracking-[0.2em] uppercase text-foreground hover:text-accent transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
              aria-label="Valora Home"
            >
              VL
            </NavLink>
          </SimpleTooltip>
        ) : (
          <NavLink
            to="/"
            onClick={onCloseMobile}
            onPointerEnter={() => prefetchRoute('landing')}
            className="inline-flex items-baseline focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring rounded-sm py-0.5 hover:opacity-80 transition-opacity"
            aria-label="Valora Home"
          >
            <span className="text-sm font-medium tracking-[0.26em] uppercase text-foreground">
              Valora
            </span>
          </NavLink>
        )}

        {!isMobile && !isCompact && onToggleCollapse && (
          <SimpleTooltip content="Collapse sidebar (Ctrl+B)">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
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
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <div
        className={cn('flex-1 overflow-y-auto py-5 space-y-6', isCompact ? 'px-2' : 'pl-5 pr-3')}
      >
        <div>
          {!isCompact && (
            <div className="mb-2.5 px-1 text-[10px] font-mono uppercase tracking-[0.18em] text-foreground-subtle">
              Analytics
            </div>
          )}
          <LineSidebar
            items={primaryNavItems}
            startIndex={1}
            isCompact={isCompact}
            isMobile={isMobile}
            showIndex={!isCompact}
            showMarker={!isCompact}
            proximityRadius={80}
            maxShift={5}
            markerLength={16}
            markerGap={6}
            itemGap={3}
            onItemClick={onCloseMobile}
          />
        </div>

        <div>
          {!isCompact && (
            <div className="mb-2.5 px-1 text-[10px] font-mono uppercase tracking-[0.18em] text-foreground-subtle">
              System
            </div>
          )}
          <LineSidebar
            items={secondaryNavItems}
            startIndex={primaryNavItems.length + 1}
            isCompact={isCompact}
            isMobile={isMobile}
            showIndex={!isCompact}
            showMarker={!isCompact}
            proximityRadius={80}
            maxShift={5}
            markerLength={16}
            markerGap={6}
            itemGap={3}
            onItemClick={onCloseMobile}
          />
        </div>
      </div>

      {/* Quiet Workspace Footer */}
      <div className="border-t border-border px-3 py-3">
        {isCompact ? (
          <div className="flex justify-center">
            {onToggleCollapse && (
              <SimpleTooltip content="Expand sidebar (Ctrl+B)" side="right">
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Expand sidebar"
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              </SimpleTooltip>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between px-2 font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            <span>{DATA_MODE === 'api' ? 'Live Workspace' : 'Demo Mode'}</span>
            <span className="text-border-strong">/</span>
            <span>90d Horizon</span>
          </div>
        )}
      </div>
    </aside>
  )
}

export default AppSidebar
