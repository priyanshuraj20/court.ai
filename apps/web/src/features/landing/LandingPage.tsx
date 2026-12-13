import { Menu, X } from 'lucide-react';
import { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { CourtLogo } from '../../components/CourtLogo';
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
    title: 'Hearing records are hard to search.',
    description:
      'Audio recordings and manual notes delay verification when teams need exact moments. COURT AI turns hearing audio into timestamped, editable draft transcripts.',
    photoSrc: '/photos/late-hearings.jpg',
    photoAlt: 'Courtroom stenographer desk and hearing notes',
    illustration: LateHearingIllustration,
  },
  {
    title: 'Documents are difficult to process.',
    description:
      'Scanned orders and multi-page filings trap key dates inside flat images. COURT AI extracts text page by page so documents become searchable with citations.',
    photoSrc: '/photos/scanned-files.jpg',
    photoAlt: 'Stacked paper court case bundles',
    illustration: PaperFilesIllustration,
  },
  {
    title: 'Case information is fragmented.',
    description:
      'When filings, schedules and counsel permissions sit in separate logs, coordination slows down. COURT AI links cases, hearings, documents and access grants together.',
    photoSrc: '/photos/scattered-files.jpg',
    photoAlt: 'Close-up of Indian court case register and stamped order sheet',
    illustration: null,
  },
  {
    title: 'Citizens lack clear updates.',
    description:
      'Litigants often struggle to follow hearing dates or interpret formal order language. COURT AI offers public-safe case search, tracked updates and plain-language explanations.',
    photoSrc: '/photos/citizens-waiting.jpg',
    photoAlt: 'Litigants outside a court hall holding legal papers',
    illustration: CitizensGuessingIllustration,
  },
];

const WORKFLOW_STEPS = [
  {
    title: 'Register the case.',
    description:
      'Court Staff record case identifiers, party details and visibility scope in one validated registry workflow.',
    screenSrc: '/screens/case-page.png',
    screenAlt: 'COURT AI case registration and timeline workspace',
  },
  {
    title: 'Organise and index documents.',
    description:
      'Uploaded PDFs are stored privately, processed page by page with OCR when needed, and indexed with exact page numbers preserved.',
    screenSrc: '/screens/document-ingestion.png',
    screenAlt: 'COURT AI document upload and OCR status view',
  },
  {
    title: 'Schedule hearings.',
    description:
      'Staff assign eligible Judges within the same court, prevent overlapping hearing slots and maintain an auditable schedule.',
    screenSrc: '/screens/case-page.png',
    screenAlt: 'COURT AI hearing schedule and conflict check view',
  },
  {
    title: 'Review hearing records and AI-assisted summaries.',
    description:
      'Judges transcribe hearing audio, edit draft segments and speaker labels, query indexed files and approve summaries.',
    screenSrc: '/screens/transcript-review.png',
    screenAlt: 'COURT AI timestamped hearing transcript review editor',
  },
  {
    title: 'Share permitted case updates.',
    description:
      'Public-safe case status, hearing dates and tracked-case notifications reach Citizens alongside English and Hindi order explanations.',
    screenSrc: '/screens/citizen-view.png',
    screenAlt: 'COURT AI citizen case status and plain-language explanation',
  },
];

const PLATFORM_CAPABILITIES = [
  {
    id: 'roles',
    badge: 'Access',
    headline: '6 roles',
    title: 'Role-based workspaces',
    description: 'Dedicated portals for Super Admin, Court Admin, Court Staff, Judge, Lawyer and Citizen.',
  },
  {
    id: 'docs',
    badge: 'Indexing',
    headline: 'OCR + PDF',
    title: 'Document intelligence',
    description: 'Selectable and scanned PDF extraction with page-level vector indexing.',
  },
  {
    id: 'transcripts',
    badge: 'Audio',
    headline: 'Timestamped',
    title: 'Hearing transcripts',
    description: 'Draft transcription with editable segments, speaker labels and approval history.',
  },
  {
    id: 'rag',
    badge: 'Retrieval',
    headline: 'Cited',
    title: 'Evidence-grounded AI',
    description: 'Question answering, document comparison and summaries linked to source pages.',
  },
  {
    id: 'isolation',
    badge: 'Governance',
    headline: 'Scoped',
    title: 'Court and case-level access',
    description: 'Tenant isolation, explicit Lawyer case grants and public-safe Citizen views.',
  },
];

const SAFETY_PILLARS = [
  {
    rule: 'RULE 01',
    control: 'Human review gate',
    title: 'People make decisions. AI assists.',
    description:
      'AI-generated transcripts, summaries and plain-language explanations remain drafts subject to authorised human review.',
  },
  {
    rule: 'RULE 02',
    control: 'Page-level citation',
    title: 'Answers must show their evidence.',
    description:
      'Responses link to retrieved document pages or transcript segments and abstain when supporting evidence is unavailable.',
  },
  {
    rule: 'RULE 03',
    control: 'Court & role RBAC',
    title: 'Private records stay protected.',
    description:
      'Access is filtered by court, role and case-level permissions so restricted files remain hidden from unauthorised users.',
  },
];

const FIVE_PROBLEMS = [
  {
    num: '01',
    title: 'Fragmented case records',
    problem:
      'Case details, filings, hearing dates and status updates often sit across separate records. Finding the complete history of a case requires repeated searches and manual coordination.',
    solution: 'Centralised case registry, case timelines and hearing management.',
  },
  {
    num: '02',
    title: 'Paper-heavy documentation',
    problem:
      'Scanned PDFs and lengthy legal documents make it difficult to locate relevant information. Important details remain buried until documents are manually reviewed or processed.',
    solution: 'Document extraction, OCR support and searchable document intelligence.',
  },
  {
    num: '03',
    title: 'Inaccessible hearing records',
    problem:
      'Audio recordings and spoken submissions are difficult to review, search and reference without a reliable transcript.',
    solution: 'Timestamped audio transcription, editable transcripts and human review.',
  },
  {
    num: '04',
    title: 'Disconnected court workflows',
    problem:
      'Case registration, Judge assignment, hearing scheduling and document processing require coordination across multiple activities. Poorly connected workflows create delays and repeated administrative work.',
    solution: 'Connected case, hearing and document workflows with role-based access.',
  },
  {
    num: '05',
    title: 'Limited citizen visibility',
    problem:
      'Citizens often struggle to locate case progress information or understand formal case updates written in complex legal language.',
    solution: 'Public-safe case information and accessible explanations.',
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
              : user?.role === 'CITIZEN'
                ? '/citizen/dashboard'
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
            <a href="#capabilities" className="hover:text-[var(--text)] transition-colors">
              Capabilities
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
            <a href="#capabilities" onClick={() => setMobileOpen(false)} className="block text-[var(--text-muted)]">
              Capabilities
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

        <div className="relative mx-auto max-w-[1060px] px-6 text-center space-y-7">
          <h1
            className="heading-editorial text-[clamp(38px,5.8vw,78px)] leading-[1.06] text-[var(--text)]"
            style={{ textShadow: '0 2px 24px rgba(0, 0, 0, 0.55)' }}
          >
            Case records, documents and hearings. All connected.
          </h1>

          <p
            className="mx-auto max-w-2xl text-lg sm:text-xl text-[var(--text)] leading-relaxed"
            style={{ textShadow: '0 2px 24px rgba(0, 0, 0, 0.55)' }}
          >
            COURT AI brings case management, document intelligence, hearing transcripts and
            accessible case information together — with controlled access and human oversight.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to={workspaceHref}
              className="rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              Explore the workspace
            </Link>
            <a
              href="#how-it-works"
              className="rounded-full border border-[rgba(243,236,221,0.45)] bg-transparent px-7 py-3 text-sm font-medium text-[var(--text)] hover:border-[rgba(243,236,221,0.8)] transition-colors"
            >
              See how it works
            </a>
          </div>

          <p className="pt-8 text-xs tracking-wide text-[#D8CDB8]">
            Independent legal-tech platform · Controlled access · Human oversight
          </p>
        </div>
      </section>

      {/* 2. THE PROBLEM (warm black editorial split + 5 distinct challenges) */}
      <section id="problem" className="bg-[var(--bg)] text-[var(--text)] pt-28 pb-20 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1320px] px-6 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium text-[var(--text)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                The problem
              </span>
            </div>

            <div className="lg:col-span-8 space-y-6">
              <h2 className="heading-editorial text-[clamp(34px,4.8vw,64px)] leading-[1.06] text-[var(--text)]">
                Five challenges that make court workflows harder.
              </h2>

              <p className="max-w-2xl text-base sm:text-lg text-[var(--text-muted)] leading-relaxed">
                From managing case records to understanding hearing proceedings, disconnected
                information creates unnecessary work for court staff, legal professionals and
                citizens.
              </p>

              <a
                href="#how-it-works"
                className="inline-block rounded-full border border-[var(--border-light)] bg-transparent px-6 py-2.5 text-sm font-medium text-[var(--text)] hover:border-[var(--text)] transition-colors"
              >
                See how it works
              </a>
            </div>
          </div>

          <div className="border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {FIVE_PROBLEMS.map((item) => (
              <div
                key={item.num}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-7 sm:p-8 border-l-2 border-l-[var(--accent)] items-start"
              >
                <div className="lg:col-span-4 flex items-baseline gap-4">
                  <span className="font-mono text-xs tracking-widest text-[var(--accent)] shrink-0">
                    {item.num}
                  </span>
                  <h3 className="heading-editorial text-2xl text-[var(--text)]">{item.title}</h3>
                </div>

                <p className="lg:col-span-4 text-sm text-[var(--text-muted)] leading-relaxed">
                  {item.problem}
                </p>

                <div className="lg:col-span-4 lg:border-l lg:border-[var(--border)] lg:pl-6 space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                    How COURT AI helps
                  </span>
                  <p className="text-sm text-[var(--text)] leading-relaxed">{item.solution}</p>
                </div>
              </div>
            ))}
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
              From case registration to informed access.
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

      {/* 4. PLATFORM CAPABILITIES STAIRCASE (surface columns + brick-red top border) */}
      <section id="capabilities" className="bg-[var(--bg)] text-[var(--text)] py-28 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1320px] px-6 space-y-16">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium text-[var(--text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              Platform capabilities
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,60px)] leading-[1.06] text-[var(--text)]">
              Built around connected workflows and controlled access.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
            {PLATFORM_CAPABILITIES.map((cap, idx) => (
              <div
                key={cap.id}
                className={`bg-[var(--surface)] border border-[var(--border)] border-t-2 border-t-[var(--accent)] p-6 min-h-[240px] flex flex-col justify-between ${STAIRCASE_OFFSETS[idx] ?? ''}`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-mono tracking-widest">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                    {cap.badge}
                  </span>
                </div>

                <div className="my-5 space-y-1.5">
                  <p className="heading-editorial text-3xl text-[var(--text)]">{cap.headline}</p>
                  <p className="text-sm font-medium text-[var(--text)]">{cap.title}</p>
                </div>

                <p className="border-t border-[var(--border)] pt-4 text-xs leading-relaxed text-[var(--text-muted)]">
                  {cap.description}
                </p>
              </div>
            ))}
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
                Explore COURT AI.
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Experience a connected workspace for case records, legal documents and hearing workflows.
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
              <a href="#capabilities" className="hover:text-[var(--text)] transition-colors">
                Capabilities
              </a>
              <Link to={workspaceHref} className="hover:text-[var(--text)] transition-colors">
                Open workspace
              </Link>
            </nav>
          </div>

          <p className="border-t border-[var(--border)] pt-8 text-xs text-[var(--text-muted)]">
            COURT AI is an independent legal-tech platform. It is not affiliated with or operated by any
            government or official court authority. Demonstration environments may use synthetic data.
          </p>
        </div>
      </footer>
    </div>
  );
}
