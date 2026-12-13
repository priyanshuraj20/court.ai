import { Menu, X } from 'lucide-react';
import { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { CourtLogo } from '../../components/CourtLogo';
import { formatMetricValue, PROJECT_METRICS } from '../../content/metrics';
import { useAuth } from '../../lib/auth-context';
import {
  CitizensGuessingIllustration,
  LateHearingIllustration,
  PaperFilesIllustration,
  SafeImage,
} from './FrictionIllustrations';
import { WorkflowScreenPreview } from './WorkflowScreenPreview';

const IsometricCourtroom = lazy(() =>
  import('./IsometricCourtroom').then((m) => ({ default: m.IsometricCourtroom })),
);

const FRICTIONS = [
  {
    title: 'Late hearing records',
    description:
      'Oral submissions wait in audio queues or handwritten notes before anyone can read or verify them.',
    photoSrc: '/photos/late-hearings.jpg',
    photoAlt: 'Courtroom stenographer desk and hearing notes',
    illustration: LateHearingIllustration,
  },
  {
    title: 'Paper and scanned files',
    description:
      'Scanned PDFs hide key dates and orders inside images until each page is extracted and indexed.',
    photoSrc: '/photos/scanned-files.jpg',
    photoAlt: 'Stacked paper court case bundles',
    illustration: PaperFilesIllustration,
  },
  {
    title: 'Scattered case data',
    description:
      'Filings, schedules, and status updates sit across separate desks instead of one controlled record.',
    photoSrc: '/photos/scattered-files.jpg',
    photoAlt: 'Close-up of Indian court case register and stamped order sheet',
    illustration: null,
  },
  {
    title: 'Citizens left guessing',
    description:
      'Litigants struggle to find hearing dates or understand formal order text in plain language.',
    photoSrc: '/photos/citizens-waiting.jpg',
    photoAlt: 'Litigants outside a court hall holding legal papers',
    illustration: CitizensGuessingIllustration,
  },
];

const WORKFLOW_STEPS = [
  {
    title: 'Register the case.',
    description:
      'Court Staff record case identifiers, filing date, and visibility scope in a single validated transaction.',
    screenSrc: '/screens/case-page.png',
    screenAlt: 'COURT AI case registration and timeline workspace',
  },
  {
    title: 'Upload and read the documents.',
    description:
      'PDFs are stored privately, checked page by page, and indexed with exact page numbers preserved.',
    screenSrc: '/screens/document-ingestion.png',
    screenAlt: 'COURT AI document upload and OCR status view',
  },
  {
    title: 'Record the hearing.',
    description:
      'Judges upload hearing audio and review timestamped draft transcripts with neutral speaker labels.',
    screenSrc: '/screens/transcript-review.png',
    screenAlt: 'COURT AI timestamped hearing transcript review editor',
  },
  {
    title: 'Ask a question and get the page.',
    description:
      'Authorised users query case files and inspect answers linked directly to supporting source pages.',
    screenSrc: '/screens/document-qa.png',
    screenAlt: 'COURT AI document Q&A with highlighted page citation',
  },
  {
    title: 'Update the citizen.',
    description:
      'Public-safe status, next hearing dates, and plain-language order explanations reach litigants clearly.',
    screenSrc: '/screens/citizen-view.png',
    screenAlt: 'COURT AI citizen case status and plain-language explanation',
  },
];

const SAFETY_PILLARS = [
  {
    rule: 'RULE 01',
    control: 'Human review gate',
    title: 'People decide, AI drafts.',
    description:
      'Transcripts, summaries, and explanations remain drafts until an authorised person reviews them.',
  },
  {
    rule: 'RULE 02',
    control: 'Page-level citation',
    title: 'Every answer shows its page.',
    description:
      'Responses cite retrieved document pages or transcript segments and abstain when evidence is absent.',
  },
  {
    rule: 'RULE 03',
    control: 'Court & role RBAC',
    title: 'Private files stay private.',
    description:
      'Object storage stays unexposed and retrieval filters strictly by active user and case permissions.',
  },
];

const STAIRCASE_OFFSETS = ['md:mt-24', 'md:mt-16', 'md:mt-10', 'md:mt-4', 'md:mt-0'];

export function LandingPage() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const workspaceHref =
    user?.role === 'SUPER_ADMIN'
      ? '/super-admin/dashboard'
      : user?.role === 'COURT_ADMIN'
        ? '/court-admin/dashboard'
        : user?.role === 'COURT_STAFF'
          ? '/court-staff/dashboard'
          : user?.role === 'JUDGE'
            ? '/judge/dashboard'
            : user?.role === 'LAWYER'
              ? '/lawyer/dashboard'
              : user
                ? '/portal-pending'
                : '/login';

  return (
    <div id="top" className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/95">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between px-6 py-4">
          <a href="#top" className="focus:outline-none">
            <CourtLogo variant="dark" className="h-10 w-auto" />
          </a>

          <nav
            className="hidden md:flex items-center gap-8 text-sm text-[var(--text-muted)]"
            aria-label="Primary"
          >
            <a href="#problem" className="hover:text-[var(--text)] transition-colors">
              The problem
            </a>
            <a href="#how-it-works" className="hover:text-[var(--text)] transition-colors">
              How it works
            </a>
            <a href="#metrics" className="hover:text-[var(--text)] transition-colors">
              Metrics
            </a>
            <a href="#safety" className="hover:text-[var(--text)] transition-colors">
              Safety
            </a>
            <Link to="/cases" className="hover:text-[var(--text)] transition-colors">
              Public Cases
            </Link>
          </nav>

          <div className="hidden md:flex items-center">
            <Link
              to={workspaceHref}
              className="rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              Sign in
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            className="md:hidden rounded-full border border-[var(--border-light)] p-2 text-[var(--text)]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="md:hidden border-t border-[var(--border)] bg-[var(--bg)] px-6 py-4 space-y-3 text-sm">
            <a href="#problem" onClick={() => setMobileOpen(false)} className="block text-[var(--text-muted)]">
              The problem
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="block text-[var(--text-muted)]"
            >
              How it works
            </a>
            <a href="#metrics" onClick={() => setMobileOpen(false)} className="block text-[var(--text-muted)]">
              Metrics
            </a>
            <a href="#safety" onClick={() => setMobileOpen(false)} className="block text-[var(--text-muted)]">
              Safety
            </a>
            <Link
              to={workspaceHref}
              onClick={() => setMobileOpen(false)}
              className="inline-block rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
            >
              Sign in
            </Link>
          </div>
        ) : null}
      </header>

      {/* 1. HERO (warm black overlay + full-bleed courtroom photo) */}
      <section className="relative overflow-hidden bg-[var(--bg)] py-28 sm:py-36">
        <div className="absolute inset-0">
          <SafeImage
            src="/photos/hero-court.jpg"
            alt="Traditional Indian court registry office with stacked paper case files"
            className="h-full w-full object-cover"
            placeholderClassName="bg-[var(--bg)]"
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: 'rgba(13, 10, 8, 0.62)' }}
          />
        </div>

        <div className="relative mx-auto max-w-[1100px] px-6 text-center space-y-8">
          <h1
            className="heading-editorial text-[clamp(42px,6.5vw,88px)] leading-[1.04] text-[var(--text)]"
            style={{ textShadow: '0 2px 24px rgba(0, 0, 0, 0.55)' }}
          >
            Case files, hearings and orders. In one place.
          </h1>

          <p
            className="mx-auto max-w-2xl text-base sm:text-lg text-[var(--text)] leading-relaxed"
            style={{ textShadow: '0 2px 24px rgba(0, 0, 0, 0.55)' }}
          >
            COURT AI is an independent prototype that connects case records, document search,
            hearing transcripts and plain-language updates, with access control and human review.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to={workspaceHref}
              className="rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              Open workspace
            </Link>
            <a
              href="#how-it-works"
              className="rounded-full border border-[rgba(243,236,221,0.45)] bg-transparent px-7 py-3 text-sm font-medium text-[var(--text)] hover:border-[rgba(243,236,221,0.8)] transition-colors"
            >
              See how it works
            </a>
          </div>

          <p className="pt-8 text-xs tracking-wide text-[#D8CDB8]">
            Prototype. Synthetic data. Not an official court system.
          </p>
        </div>
      </section>

      {/* 2. THE PROBLEM (warm black editorial split) */}
      <section id="problem" className="bg-[var(--bg)] text-[var(--text)] pt-28 pb-16 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium text-[var(--text)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                The problem
              </span>
            </div>

            <div className="lg:col-span-8 space-y-8">
              <h2 className="heading-editorial text-[clamp(36px,5vw,68px)] leading-[1.06] text-[var(--text)]">
                Court work is slow because information is scattered.
              </h2>

              <a
                href="#how-it-works"
                className="inline-block rounded-full border border-[var(--border-light)] bg-transparent px-6 py-2.5 text-sm font-medium text-[var(--text)] hover:border-[var(--text)] transition-colors"
              >
                See how it works
              </a>

              <div className="border-t border-[var(--border)] pt-8 space-y-5 max-w-2xl text-base text-[var(--text-muted)] leading-relaxed">
                <p>
                  Every case creates connected tasks: registering filings, organising scanned
                  bundles, scheduling hearings, transcribing spoken submissions, and communicating
                  outcomes.
                </p>
                <p>
                  When each step sits in a separate folder or manual log, staff repeat data entry,
                  judges and lawyers spend hours hunting for passages, and citizens leave unsure of
                  what happened.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2B. COURTROOM ILLUSTRATION (interactive Three.js isometric courtroom) */}
      <section className="bg-[var(--bg)] text-[var(--text)] pb-24">
        <div className="mx-auto max-w-[1320px] px-6">
          <Suspense
            fallback={
              <div className="h-[460px] w-full rounded-xl bg-[var(--surface)] animate-pulse" />
            }
          >
            <IsometricCourtroom />
          </Suspense>
        </div>
      </section>

      {/* 3. HOW A CASE FLOWS (warm black vertical timeline + workflow UI previews) */}
      <section id="how-it-works" className="bg-[var(--bg)] text-[var(--text)] py-28 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1320px] px-6 space-y-20">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium text-[var(--text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              How a case flows
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,60px)] leading-[1.06] text-[var(--text)]">
              Five steps from registration to citizen update.
            </h2>
          </div>

          <div className="relative border-l border-[var(--border)] pl-8 sm:pl-12 space-y-20">
            {WORKFLOW_STEPS.map((step, index) => (
              <div
                key={step.title}
                className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
              >
                <span
                  className="absolute -left-[37px] sm:-left-[53px] top-2 h-2.5 w-2.5 rounded-full bg-[var(--accent)]"
                  aria-hidden="true"
                />
                <div className="lg:col-span-5 space-y-3">
                  <h3 className="heading-editorial text-2xl sm:text-3xl text-[var(--text)]">
                    {step.title}
                  </h3>
                  <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
                    {step.description}
                  </p>
                </div>

                <div className="lg:col-span-7">
                  <WorkflowScreenPreview
                    stepIndex={index}
                    screenSrc={step.screenSrc}
                    screenAlt={step.screenAlt}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. NUMBERS STAIRCASE (surface columns + brick-red top border) */}
      <section id="metrics" className="bg-[var(--bg)] text-[var(--text)] py-28 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1320px] px-6 space-y-16">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium text-[var(--text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              Measured status
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,60px)] leading-[1.06] text-[var(--text)]">
              Prototype scope and test measurements.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
            {PROJECT_METRICS.map((metric, idx) => {
              const isMeasured = metric.value !== null;
              return (
                <div
                  key={metric.id}
                  className={`bg-[var(--surface)] border border-[var(--border)] border-t-2 border-t-[var(--accent)] p-6 min-h-[224px] flex flex-col justify-between ${STAIRCASE_OFFSETS[idx] ?? ''}`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-mono tracking-widest">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isMeasured ? 'bg-[var(--accent)]' : 'bg-[var(--border-light)]'
                        }`}
                        aria-hidden="true"
                      />
                      {isMeasured ? 'Tracked' : 'Pending'}
                    </span>
                  </div>

                  <div className="my-6">
                    {!isMeasured ? (
                      <p className="text-base font-normal text-[var(--text-muted)]">
                        {formatMetricValue(metric.value)}
                      </p>
                    ) : (
                      <p className="heading-editorial text-4xl sm:text-5xl text-[var(--text)]">
                        {formatMetricValue(metric.value)}
                      </p>
                    )}
                  </div>

                  <p className="border-t border-[var(--border)] pt-4 text-sm text-[var(--text-muted)]">
                    {metric.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. BARRIERS / FOUR FRICTIONS (surface section + warm black 1px bordered grid) */}
      <section className="bg-[var(--surface)] text-[var(--text)] py-28 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1320px] px-6 space-y-12">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-1.5 text-xs font-medium text-[var(--text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              Barriers in daily court work
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,58px)] leading-[1.06] text-[var(--text)] max-w-2xl">
              Four frictions across the case lifecycle.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[var(--border)]">
            {FRICTIONS.map((item) => {
              const Illustration = item.illustration;
              return (
                <div
                  key={item.title}
                  className="flex flex-col justify-between border-r border-b border-[var(--border)] bg-[var(--bg)]"
                >
                  <div>
                    <div className="h-48 w-full overflow-hidden border-b border-[var(--border)]">
                      <SafeImage
                        src={item.photoSrc}
                        alt={item.photoAlt}
                        className="h-full w-full object-cover"
                        fallback={Illustration ? <Illustration /> : undefined}
                      />
                    </div>

                    <div className="p-7 pb-0">
                      <h3 className="heading-editorial text-2xl text-[var(--text)]">{item.title}</h3>
                      <p className="mt-3 text-sm text-[var(--text-muted)] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="p-7 pt-6">
                    <a
                      href="#how-it-works"
                      className="text-sm font-medium text-[var(--text)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-colors"
                    >
                      See how it works
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. HOW WE KEEP IT SAFE (warm black editorial 3-column) */}
      <section id="safety" className="bg-[var(--bg)] text-[var(--text)] py-28 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1320px] px-6 space-y-16">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium text-[var(--text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              How we keep it safe
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,60px)] leading-[1.06] text-[var(--text)]">
              Access rules and human review stay in charge.
            </h2>
          </div>

          <div className="border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {SAFETY_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="grid grid-cols-1 md:grid-cols-12 gap-6 p-8 border-l-2 border-l-[var(--accent)] items-start"
              >
                <div className="md:col-span-5 space-y-2">
                  <span className="block font-mono text-xs tracking-widest text-[var(--accent)]">
                    {pillar.rule}
                  </span>
                  <h3 className="heading-editorial text-2xl sm:text-3xl text-[var(--text)]">
                    {pillar.title}
                  </h3>
                </div>
                <div className="md:col-span-7 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed max-w-xl">
                    {pillar.description}
                  </p>
                  <span className="shrink-0 self-start border border-[var(--border-light)] bg-[var(--bg)] px-3 py-1 font-mono text-xs text-[var(--text-muted)]">
                    {pillar.control}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. CTA BAND (surface block inside warm black) */}
      <section className="bg-[var(--bg)] py-24 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="bg-[var(--surface)] border border-[var(--border)] px-8 py-14 sm:px-14 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
            <div className="space-y-2">
              <h2 className="heading-editorial text-3xl sm:text-5xl text-[var(--text)]">
                Try the prototype.
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Sign in with your platform account or accept a Court Admin invitation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to={workspaceHref}
                className="rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors"
              >
                Open workspace
              </Link>
              <Link
                to="/accept-invitation"
                className="rounded-full border border-[rgba(243,236,221,0.45)] bg-transparent px-7 py-3 text-sm font-medium text-[var(--text)] hover:border-[rgba(243,236,221,0.8)] transition-colors"
              >
                Accept invitation
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FOOTER (warm black) */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-16">
        <div className="mx-auto max-w-[1320px] px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <CourtLogo variant="dark" className="h-10 w-auto" />
            <nav className="flex flex-wrap gap-8 text-sm text-[var(--text-muted)]" aria-label="Footer">
              <a href="#problem" className="hover:text-[var(--text)] transition-colors">
                The problem
              </a>
              <a href="#how-it-works" className="hover:text-[var(--text)] transition-colors">
                How it works
              </a>
              <a href="#metrics" className="hover:text-[var(--text)] transition-colors">
                Metrics
              </a>
              <Link to={workspaceHref} className="hover:text-[var(--text)] transition-colors">
                Open workspace
              </Link>
            </nav>
          </div>

          <p className="border-t border-[var(--border)] pt-8 text-xs text-[var(--text-muted)]">
            COURT AI is an independent educational prototype. Not an official court deployment.
          </p>
        </div>
      </footer>
    </div>
  );
}
