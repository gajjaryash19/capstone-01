Dr. Unslopovich's diagnosis
Verdict: The ledger foundation and URL-synced analytics are sound, but generic "Something went wrong" error copy, an indigo canvas glow, and unverified live rendering hold it in outpatient care.
Stack: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, GSAP, Motion (Web app + landing site)
Reviewed: LandingPage + AppLayout/OverviewPage/CustomersDirectoryView + Auth/Feedback components (profile: Web app with source; code only, no running browser)
Score: 19/24 Outpatient  Task path 3 · Truth 4 · Native fit ~3 · States ~3 · Access ~3 · Specificity 3
Performance: Not profiled.

Noticeable
- frontend/src/components/feedback/ErrorBoundary.tsx:44 Generic `"Something went wrong"` heading gives no cause or product context -> Name what failed in Vyora (e.g., `"This view failed to render"`) and keep the recovery action.
- frontend/src/components/feedback/ErrorState.tsx:14 Default message `"Something went wrong while loading this data. Please try again."` is generic -> State that analytics data could not be fetched from the API and suggest retrying or checking the connection.
- frontend/src/features/landing/components/HeroSculptureCanvas.tsx:136 `ctx.createRadialGradient` paints an indigo/blue ambient glow (`rgba(59, 98, 255, 0.18)`, `rgba(99, 102, 241, 0.07)`) behind the sculpture -> Remove the ambient glow or use a flat theme surface.

Minor
- frontend/src/features/landing/components/LandingHero.tsx:260, frontend/src/features/landing/components/LandingNav.tsx:250, frontend/src/app/routes/LoginPage.tsx:184, frontend/src/app/routes/ForgotPasswordPage.tsx:95 (and 3 more) Circular `h-8 w-8 rounded-full bg-accent` arrow icon tiles inside pill CTAs (`icon-tile`) -> Use an inline arrow icon in the button text color.
- frontend/src/features/landing/primitives/Eyebrow.tsx:20 Decorative `h-1.5 w-1.5 rounded-full bg-primary` status dot next to every section eyebrow (`status-dot`) -> Remove the dot or reserve dots strictly for live status indicators.
- frontend/src/features/landing/components/LandingRetentionSection.tsx:211 Cards tilt and lift on hover (`hover:rotate-0 hover:-translate-y-1`) -> Keep hover to a subtle border or surface step.
- frontend/src/app/layouts/AppLayout.tsx:154 and frontend/src/features/landing/LandingView.tsx:47 `outline-none` on `<main tabIndex={-1}>` skip-link targets -> Prefer `focus:outline-none` or a subtle `:focus-visible` ring so programmatic skip-link focus remains clear.

Worth keeping
- frontend/src/styles/theme.css:83-208 Cohesive two-surface graphite/paper ramp with one cobalt accent (`#a4b7ff` / `#4460d6`) and `tabular-nums` ledger typography.
- frontend/src/features/customers/hooks/useCustomerDirectory.ts:44-100 Search query, segment/risk filters, sort, and pagination all live in URL search params.
- frontend/index.html:5,17-40 Viewport zoom stays enabled and inline theme script prevents dark/light flash before first paint.
- frontend/src/features/clv-overview/components/LiveOverviewView.tsx:168-274 Explicit null handling, real holdout baseline comparisons, and dedicated loading/empty/error states.

Not checked
- Live rendered screenshots at 375, 768, 1280, and 1920 wide in light and dark mode (reviewed from code only).
- 200% browser zoom reflow, live keyboard tab order, and computed DOM contrast ratios.
- Runtime performance (LCP, INP, CLS, long tasks, and list scroll FPS — performance not profiled).
