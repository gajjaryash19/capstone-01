import { Link } from 'react-router-dom'
import {
  GITHUB_ISSUES_URL,
  LegalPageLayout,
  type LegalSection,
} from '@/app/layouts/LegalPageLayout'

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'data-we-process',
    heading: 'Data Processed in Vyora',
    content: (
      <>
        <p>
          Vyora only processes data required to authenticate your workspace and run customer revenue
          analytics:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="text-foreground">Account details:</strong> Email address, optional
            display name, and authentication provider metadata managed through Supabase Auth (email
            and password or Google OAuth).
          </li>
          <li>
            <strong className="text-foreground">Uploaded transaction datasets:</strong> CSV or TSV
            files you upload via the Upload CSV flow, including mapped customer identifiers, order
            dates, amounts (including returns), optional names/emails/countries/segments, and saved
            column mapping preferences.
          </li>
          <li>
            <strong className="text-foreground">Workspace activity records:</strong> Audit trail
            entries for dataset uploads, configuration updates, deletions, and teammate invitations.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'how-data-is-used',
    heading: 'How Your Data Is Used',
    content: (
      <p>
        Uploaded records are used strictly within your isolated workspace to check file formatting,
        include cancellations and returns, summarize past order patterns (without peeking at future
        orders), train and test 90-day sales forecast models, and display dashboards back to you.
        Vyora does not sell uploaded datasets or use them for advertising profiles.
      </p>
    ),
  },
  {
    id: 'isolation-and-security',
    heading: 'Workspace Isolation & Reference Data',
    content: (
      <>
        <p>
          Authenticated API requests are scoped to your workspace account and separated at the
          database layer. When running in public demo or development environments, use only public
          or synthetic datasets such as the included sample orders CSV or the UCI Online Retail II
          reference snapshot rather than private personal customer records.
        </p>
        <p>
          When backend error monitoring is enabled by an operator via Sentry,{' '}
          <code className="font-mono text-xs text-foreground">send_default_pii</code> is disabled.
        </p>
      </>
    ),
  },
  {
    id: 'cookies-and-storage',
    heading: 'Cookies & Browser Storage',
    content: (
      <>
        <p>
          Vyora does <strong className="text-foreground">not</strong> load third-party advertising
          pixels, cross-site trackers, or behavioral analytics cookies. The browser only stores
          strictly necessary client state:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Authentication session tokens issued by Supabase Auth so you stay signed in.</li>
          <li>
            UI preference keys in <code className="font-mono text-xs">localStorage</code> for theme
            selection, reduced-motion preference, and onboarding guide dismissal. Your active
            dataset selection is kept in memory only during the session.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'retention-and-deletion',
    heading: 'Retention & Self-Service Deletion',
    content: (
      <>
        <p>
          Uploaded datasets remain in your workspace until you delete them. You can remove an
          individual uploaded dataset or permanently wipe all uploaded datasets, customer metrics,
          saved mappings, upload jobs, and workspace history at any time from{' '}
          <Link to="/app/profile#delete-account-data" className="text-accent hover:underline">
            Profile &amp; Settings
          </Link>
          . The shared reference demo dataset remains read-only.
        </p>
      </>
    ),
  },
  {
    id: 'contact',
    heading: 'Questions & Data Requests',
    content: (
      <p>
        Vyora is maintained as an open capstone repository. For privacy questions, security reports,
        or deployment inquiries, open an issue on{' '}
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

export function PrivacyPolicyPage() {
  return (
    <LegalPageLayout
      eyebrow="Legal · Privacy"
      title="Privacy Policy"
      summary="Plain-language summary of what Vyora stores, how uploaded CSV datasets are processed, and how you can delete your workspace data."
      lastUpdated="December 20, 2026"
      sections={PRIVACY_SECTIONS}
      siblingLink={{ to: '/terms', label: 'Terms of Service', prefetchKey: 'terms' }}
    />
  )
}

export default PrivacyPolicyPage
