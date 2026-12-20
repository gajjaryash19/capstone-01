import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { VyoraStaticLogo } from '@/components/brand/VyoraStaticLogo'
import { ThemeSwitcher } from '@/components/navigation/ThemeToggle'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'

export const GITHUB_REPO_URL = 'https://github.com/gajjaryash19/capstone-01'
export const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues`

export interface LegalSection {
  id: string
  heading: string
  content: ReactNode
}

interface LegalPageLayoutProps {
  eyebrow: string
  title: string
  summary: string
  lastUpdated: string
  sections: LegalSection[]
  siblingLink: { to: string; label: string; prefetchKey: 'privacy' | 'terms' }
}

export function LegalPageLayout({
  eyebrow,
  title,
  summary,
  lastUpdated,
  sections,
  siblingLink,
}: LegalPageLayoutProps) {
  const { user } = useAuth()

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground">
      <a
        href="#legal-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-xs pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-5 sm:px-8">
          <Link
            to="/"
            onPointerEnter={() => prefetchRoute('landing')}
            className="inline-flex shrink-0 items-center rounded-md py-1 transition-opacity hover:opacity-80 outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Vyora Home"
          >
            <VyoraStaticLogo variant="primary" size="sm" />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted hover:text-foreground transition-colors rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Homepage</span>
            </Link>
            <ThemeSwitcher className="h-9 w-9 rounded-full border border-border-strong bg-surface text-foreground hover-fine:hover:border-accent/60 hover-fine:hover:bg-surface-hover" />
            <Link
              to={user ? '/app' : '/login'}
              onPointerEnter={() => {
                if (user) {
                  prefetchRoute('appLayout')
                  prefetchRoute('overview')
                } else {
                  prefetchRoute('authLayout')
                  prefetchRoute('login')
                }
              }}
              className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {user ? 'Open Workspace' : 'Sign In'}
            </Link>
          </div>
        </div>
      </header>

      <main
        id="legal-main"
        tabIndex={-1}
        className="flex-1 mx-auto w-full max-w-4xl px-5 sm:px-8 py-12 sm:py-16 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <article className="space-y-12">
          <div className="space-y-4 border-b border-border pb-8">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-foreground-subtle">
              <span>{eyebrow}</span>
              <span>Last updated: {lastUpdated}</span>
            </div>
            <h1 className="font-display text-[clamp(2rem,4.5vw,3.25rem)] font-semibold tracking-[-0.04em] leading-[1.06] text-foreground">
              {title}
              <DisplayPeriod className="text-accent" />
            </h1>
            <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-foreground-muted text-pretty">
              {summary}
            </p>
          </div>

          <nav aria-label="On this page" className="rounded-xl border border-border bg-surface p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-foreground-subtle mb-3">
              Contents
            </p>
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
              {sections.map((section, idx) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="inline-flex items-baseline gap-2 text-foreground-muted hover:text-accent transition-colors rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-mono text-[10px] text-foreground-subtle tabular-nums">
                      0{idx + 1}
                    </span>
                    <span>{section.heading}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="space-y-10">
            {sections.map((section, idx) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-24 space-y-3 border-b border-border/70 pb-8 last:border-b-0 last:pb-0"
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-accent tabular-nums">0{idx + 1}</span>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.025em] text-foreground">
                    {section.heading}
                  </h2>
                </div>
                <div className="space-y-3 text-sm leading-[1.7] text-foreground-muted sm:pl-7">
                  {section.content}
                </div>
              </section>
            ))}
          </div>
        </article>
      </main>

      <footer className="border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-4xl px-5 sm:px-8 py-6 text-xs text-foreground-muted">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="hover:text-foreground transition-colors"
            >
              Homepage
            </Link>
            <Link
              to={siblingLink.to}
              onPointerEnter={() => prefetchRoute(siblingLink.prefetchKey)}
              className="hover:text-foreground transition-colors"
            >
              {siblingLink.label}
            </Link>
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-accent transition-colors"
            >
              <span>Project Issues</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
          <span className="font-mono text-[11px] text-foreground-subtle">
            &copy; {new Date().getFullYear()} Vyora
          </span>
        </div>
      </footer>
    </div>
  )
}

export default LegalPageLayout
