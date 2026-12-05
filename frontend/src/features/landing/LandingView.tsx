import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Database,
  FileSpreadsheet,
  Layers,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { prefersReducedMotion } from '@/lib/motion/device'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Separator } from '@/components/ui/Separator'
import { LandingNav } from './components/LandingNav'

export interface LandingViewProps {
  isRevealed?: boolean
}

const pipelineStages = [
  {
    step: '01',
    title: 'UCI Online Retail II',
    description:
      'Raw invoice-line retail transactions cleaned with strict cancellation, duplicate, and identity rules.',
    icon: FileSpreadsheet,
    tag: 'Source Data',
  },
  {
    step: '02',
    title: 'Offline Batch ML',
    description:
      'Chronological RFM feature engineering, baseline comparison, and 90-day revenue proxy modeling.',
    icon: Layers,
    tag: 'Pandas / sklearn',
  },
  {
    step: '03',
    title: 'PostgreSQL + FastAPI',
    description:
      'Validated customer metrics, predictions, and model-run metadata served via typed REST endpoints.',
    icon: Database,
    tag: 'REST Contract',
  },
  {
    step: '04',
    title: 'Analytics Dashboard',
    description:
      'Interactive React + Recharts workspace clearly separating observed history from 90-day estimates.',
    icon: BarChart3,
    tag: 'Live UI',
  },
]

const capabilities = [
  {
    title: 'Executive Overview',
    description:
      'Track total identified customers, historical net revenue, repeat purchase rate, and 90-day forward CLV proxy at a glance.',
    icon: TrendingUp,
  },
  {
    title: 'Customer Explorer & RFM',
    description:
      'Search, filter, and sort individual accounts by Recency, Frequency, Monetary value, and churn risk.',
    icon: Users,
  },
  {
    title: 'Leakage-Free Model Evaluation',
    description:
      'Inspect MAE and RMSE across chronological splits compared directly against a naive historical baseline.',
    icon: ShieldCheck,
  },
]

export function LandingView({ isRevealed = true }: LandingViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.title = 'Valora — Customer Lifetime Value Analytics'
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  useEffect(() => {
    if (!isRevealed || prefersReducedMotion() || !containerRef.current) return

    const ctx = gsap.context(() => {
      gsap.from('.hero-animate', {
        y: 22,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })

      gsap.from('.pipeline-card', {
        scrollTrigger: {
          trigger: '#pipeline-section',
          start: 'top 80%',
          once: true,
        },
        y: 28,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      })

      gsap.from('.capability-card', {
        scrollTrigger: {
          trigger: '#capabilities-section',
          start: 'top 80%',
          once: true,
        },
        y: 24,
        opacity: 0,
        duration: 0.55,
        stagger: 0.1,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      })
    }, containerRef)

    return () => ctx.revert()
  }, [isRevealed])

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-background text-foreground antialiased flex flex-col overflow-x-hidden"
    >
      <LandingNav isRevealed={isRevealed} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative border-b border-border bg-surface pt-28 pb-20 sm:pt-36 sm:pb-28">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-35 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_20%,#000_60%,transparent_100%)]"
          />
          <div className="relative mx-auto max-w-6xl px-6">
            <div className="max-w-3xl space-y-6">
              <div className="hero-animate flex flex-wrap items-center gap-2">
                <Badge variant="accent" dot>
                  90-Day Revenue Proxy
                </Badge>
                <Badge variant="outline" className="font-mono text-[11px]">
                  UCI Online Retail II • FastAPI + React
                </Badge>
              </div>

              <h1 className="hero-animate text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-foreground leading-[1.08]">
                Customer Lifetime Value, <span className="text-accent">measured honestly.</span>
              </h1>

              <p className="hero-animate text-base sm:text-lg text-foreground-muted leading-relaxed max-w-2xl">
                Turn raw retail invoice lines into clean RFM metrics, searchable customer profiles,
                and batch-produced 90-day revenue forecasts—with transparent baseline evaluation and
                zero data leakage.
              </p>

              <div className="hero-animate flex flex-wrap items-center gap-3 pt-2">
                <Button asChild size="lg" className="gap-2">
                  <Link to="/app">
                    <span>Open Analytics Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/app/customers">Browse Customer Directory</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture / Data Pipeline Flow */}
        <section
          id="pipeline-section"
          className="py-20 sm:py-24 bg-background border-b border-border"
        >
          <div className="mx-auto max-w-6xl px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-wider text-accent font-semibold">
                System Architecture
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Offline ML pipeline separated from live analytics
              </h2>
              <p className="text-sm sm:text-base text-foreground-muted leading-relaxed">
                Cleaning and model training run offline in batch. The browser queries validated
                metrics and forecasts from FastAPI—never raw spreadsheets or the database directly.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {pipelineStages.map((stage) => {
                const Icon = stage.icon
                return (
                  <Card
                    key={stage.step}
                    className="pipeline-card border-border bg-card shadow-xs hover:shadow-md transition-shadow"
                  >
                    <CardHeader className="pb-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold text-foreground-subtle">
                          STEP {stage.step}
                        </span>
                        <Badge variant="secondary" className="font-mono text-[10px]">
                          {stage.tag}
                        </Badge>
                      </div>
                      <div className="h-9 w-9 rounded-lg bg-accent-muted text-accent flex items-center justify-center">
                        <Icon className="h-4 w-4" />
                      </div>
                      <CardTitle className="text-base">{stage.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-foreground-muted leading-relaxed">
                        {stage.description}
                      </p>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>

        {/* Capabilities Section */}
        <section
          id="capabilities-section"
          className="py-20 sm:py-24 bg-surface border-b border-border"
        >
          <div className="mx-auto max-w-6xl px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-wider text-accent font-semibold">
                Analyst Workspace
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Built for marketing &amp; CRM analysts
              </h2>
              <p className="text-sm sm:text-base text-foreground-muted leading-relaxed">
                Every number in the dashboard is labeled with its cutoff date, currency, and whether
                it is observed history or a 90-day batch forecast.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {capabilities.map((item) => {
                const Icon = item.icon
                return (
                  <Card key={item.title} className="capability-card border-border bg-background/60">
                    <CardHeader className="space-y-3">
                      <div className="h-9 w-9 rounded-lg border border-border bg-surface flex items-center justify-center text-foreground">
                        <Icon className="h-4 w-4" />
                      </div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-foreground-muted leading-relaxed">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="py-16 sm:py-20 bg-background">
          <div className="mx-auto max-w-6xl px-6">
            <Card className="border-border bg-surface p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                  Ready to inspect the live CLV data?
                </h3>
                <p className="text-sm text-foreground-muted">
                  Jump straight into the executive dashboard, search customer RFM profiles, or
                  review out-of-time model evaluation metrics.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Button asChild size="lg" className="gap-2">
                  <Link to="/app">
                    <span>Launch Workspace</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/app/predictions">Model Evaluation</Link>
                </Button>
              </div>
            </Card>
          </div>
        </section>
      </main>

      <Separator />
      <footer className="bg-surface py-8">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-foreground-muted">
          <span>Valora — Customer Lifetime Value Analytics &amp; Prediction Platform</span>
          <span className="font-mono">90-Day Fixed-Horizon Revenue Proxy • Light UI</span>
        </div>
      </footer>
    </div>
  )
}

export default LandingView
