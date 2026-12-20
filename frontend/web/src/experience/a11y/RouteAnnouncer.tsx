import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

const ROUTE_TITLES: Readonly<Record<string, string>> = {
  '/': 'Vyora Home',
  '/privacy': 'Privacy Policy',
  '/terms': 'Terms of Service',
  '/login': 'Sign In',
  '/signup': 'Sign Up',
  '/forgot-password': 'Forgot Password',
  '/reset-password': 'Reset Password',
  '/auth/callback': 'Completing authentication',
  '/app': 'Overview',
  '/app/': 'Overview',
  '/app/customers': 'Customers',
  '/app/evaluation': 'Model Evaluation',
  '/app/segments': 'Segments',
  '/app/predictions': 'Predictions',
  '/app/insights': 'Insights',
  '/app/upload': 'Upload CSV',
  '/app/profile': 'Profile & Settings',
  '/app/settings': 'Profile & Settings',
}

function getRouteLabel(pathname: string): string {
  if (ROUTE_TITLES[pathname]) {
    return ROUTE_TITLES[pathname]
  }
  if (pathname.startsWith('/app/customers/') || pathname.startsWith('/customers/')) {
    return 'Customer Profile'
  }
  return 'Page Not Found'
}

export function RouteAnnouncer() {
  const { pathname } = useLocation()
  const [announcement, setAnnouncement] = useState('')
  const prevPathRef = useRef<string | null>(null)

  useEffect(() => {
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname
      return
    }
    if (prevPathRef.current === pathname) {
      return
    }
    prevPathRef.current = pathname

    const label = getRouteLabel(pathname)
    let cancelled = false
    let clearTimerId: number | null = null
    let focusRafId: number | null = null

    const announceTimerId = window.setTimeout(() => {
      if (cancelled) return
      setAnnouncement('')
      focusRafId = requestAnimationFrame(() => {
        if (cancelled) return
        setAnnouncement(`Navigated to ${label}`)

        const heading =
          document.querySelector<HTMLElement>('main h1, h1') ??
          document.querySelector<HTMLElement>('main[tabindex="-1"], #workspace-main, #landing-main')

        if (heading) {
          if (!heading.hasAttribute('tabindex')) {
            heading.setAttribute('tabindex', '-1')
          }
          heading.focus({ preventScroll: true })
        }
      })

      clearTimerId = window.setTimeout(() => {
        if (!cancelled) setAnnouncement('')
      }, 1000)
    }, 60)

    return () => {
      cancelled = true
      window.clearTimeout(announceTimerId)
      if (clearTimerId !== null) window.clearTimeout(clearTimerId)
      if (focusRafId !== null) cancelAnimationFrame(focusRafId)
    }
  }, [pathname])

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
      data-route-announcer=""
    >
      {announcement}
    </div>
  )
}

export default RouteAnnouncer
