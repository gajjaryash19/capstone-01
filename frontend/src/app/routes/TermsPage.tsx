import { Link } from 'react-router-dom'
import {
  GITHUB_ISSUES_URL,
  GITHUB_REPO_URL,
  LegalPageLayout,
  type LegalSection,
} from '@/app/layouts/LegalPageLayout'

const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'scope-of-service',
    heading: 'Scope of the Platform',
    content: (
      <p>
        Vyora is a customer sales analytics and forecasting application provided as an academic
        capstone software project (MIT License). It provides past sales summaries (with returns
        included), rule-based customer groups, accuracy checks on past months, and 90-day sales
        forecasts.
      </p>
    ),
  },
  {
    id: 'forecast-limitations',
    heading: 'Forecast & Analytics Limitations',
    content: (
      <>
        <p>All analytical outputs in Vyora carry explicit modeling boundaries:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            The 90-day prediction is a <strong className="text-foreground">revenue proxy</strong>{' '}
            preserving negative returns and credits — it is not profit, margin-adjusted lifetime
            customer value, or financial advice.
          </li>
          <li>
            Customer groups, risk levels, and chance-still-buying indicators use{' '}
            <strong className="text-foreground">simple rules</strong>, not a trained churn model.
            Missing values are left blank rather than guessed.
          </li>
          <li>
            Accuracy checks compare forecasts honestly against simple rules on later months held out
            for testing, and should be reviewed inside Model Evaluation before acting on results.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'uploaded-data',
    heading: 'Your Uploaded Data',
    content: (
      <p>
        You retain full responsibility for any transaction CSV or TSV files you upload, including
        having permission to process that data. Do not upload sensitive personal records, payment
        card numbers, or credentials. See the{' '}
        <Link to="/privacy" className="text-accent hover:underline">
          Privacy Policy
        </Link>{' '}
        for details on storage and self-service deletion.
      </p>
    ),
  },
  {
    id: 'reference-dataset',
    heading: 'Reference Dataset Attribution',
    content: (
      <p>
        Offline baseline benchmarks and reference demo outputs use the{' '}
        <a
          href="https://archive.ics.uci.edu/dataset/502/online+retail+ii"
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline"
        >
          UCI Online Retail II
        </a>{' '}
        dataset by Daqing Chen (2012), DOI 10.24432/C5CG6D, licensed under CC BY 4.0.
      </p>
    ),
  },
  {
    id: 'availability',
    heading: 'No Warranty & Acceptable Use',
    content: (
      <p>
        The software is provided &ldquo;as is&rdquo; without warranty of uninterrupted availability,
        accuracy, or fitness for a particular commercial purpose. You agree not to attempt to bypass
        workspace isolation, overload the processing API, or use the platform for unlawful
        processing.
      </p>
    ),
  },
  {
    id: 'contact',
    heading: 'Repository & Contact',
    content: (
      <p>
        Source code and license terms are published in the{' '}
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline"
        >
          Vyora GitHub repository
        </a>
        . Report defects or policy questions via{' '}
        <a
          href={GITHUB_ISSUES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline"
        >
          GitHub Issues
        </a>
        .
      </p>
    ),
  },
]

export function TermsPage() {
  return (
    <LegalPageLayout
      eyebrow="Legal · Terms"
      title="Terms of Service"
      summary="Terms and analytical boundaries governing use of the Vyora workspace, uploaded retail CSV datasets, and reference demo outputs."
      lastUpdated="December 20, 2026"
      sections={TERMS_SECTIONS}
      siblingLink={{ to: '/privacy', label: 'Privacy Policy', prefetchKey: 'privacy' }}
    />
  )
}

export default TermsPage
