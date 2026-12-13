import { Menu, X } from 'lucide-react';
import { useState } from 'react';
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
import { IsometricCourtroom } from './IsometricCourtroom';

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
    title: 'People decide, AI drafts.',
    description:
      'Transcripts, summaries, and explanations remain drafts until an authorised person reviews them.',
  },
  {
    title: 'Every answer shows its page.',
    description:
      'Responses cite retrieved document pages or transcript segments and abstain when evidence is absent.',
  },
  {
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
          : user
            ? '/portal-pending'
            : '/login';

  return (
    <div id="top" className="min-h-screen bg-black text-white">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/95">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between px-6 py-4">
          <a href="#top" className="focus:outline-none">
            <CourtLogo variant="dark" className="h-9 w-auto" />
          </a>

          <nav
            className="hidden md:flex items-center gap-8 text-sm text-slate-300"
            aria-label="Primary"
          >
            <a href="#problem" className="hover:text-white transition-colors">
              The problem
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors">
              How it works
            </a>
            <a href="#metrics" className="hover:text-white transition-colors">
              Metrics
            </a>
            <a href="#safety" className="hover:text-white transition-colors">
              Safety
            </a>
          </nav>

          <div className="hidden md:flex items-center">
            <Link
              to={workspaceHref}
              className="rounded-full bg-[#EAB34B] px-5 py-2 text-sm font-medium text-black hover:bg-[#dfa73b] transition-colors"
            >
              Open workspace
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            className="md:hidden rounded-full border border-white/20 p-2 text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="md:hidden border-t border-white/10 bg-black px-6 py-4 space-y-3 text-sm">
            <a href="#problem" onClick={() => setMobileOpen(false)} className="block text-slate-300">
              The problem
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="block text-slate-300"
            >
              How it works
            </a>
            <a href="#metrics" onClick={() => setMobileOpen(false)} className="block text-slate-300">
              Metrics
            </a>
            <a href="#safety" onClick={() => setMobileOpen(false)} className="block text-slate-300">
              Safety
            </a>
            <Link
              to={workspaceHref}
              onClick={() => setMobileOpen(false)}
              className="inline-block rounded-full bg-[#EAB34B] px-5 py-2 text-sm font-medium text-black"
            >
              Open workspace
            </Link>
          </div>
        ) : null}
      </header>

      {/* 1. HERO (black + full-bleed courtroom photo) */}
      <section className="relative overflow-hidden bg-black py-28 sm:py-36">
        <div className="absolute inset-0">
          <SafeImage
            src="/photos/hero-court.jpg"
            alt="Traditional Indian court registry office with stacked paper case files"
            className="h-full w-full object-cover"
            placeholderClassName="bg-black"
          />
          <div className="absolute inset-0 bg-black/65" />
        </div>

        <div className="relative mx-auto max-w-[1100px] px-6 text-center space-y-8">
          <h1 className="heading-editorial text-[clamp(42px,6.5vw,88px)] leading-[1.04] text-white">
            Case files, hearings and orders. In one place.
          </h1>

          <p className="mx-auto max-w-2xl text-base sm:text-lg text-slate-200 leading-relaxed">
            COURT AI is an independent prototype that connects case records, document search,
            hearing transcripts and plain-language updates, with access control and human review.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to={workspaceHref}
              className="rounded-full bg-[#EAB34B] px-7 py-3 text-sm font-medium text-black hover:bg-[#dfa73b] transition-colors"
            >
              Open workspace
            </Link>
            <a
              href="#how-it-works"
              className="rounded-full border border-white/40 bg-black/30 px-7 py-3 text-sm font-medium text-white hover:border-white transition-colors"
            >
              See how it works
            </a>
          </div>

          <p className="pt-8 text-xs tracking-wide text-slate-300">
            Prototype. Synthetic data. Not an official court system.
          </p>
        </div>
      </section>

      {/* 2. THE PROBLEM (black editorial split) */}
      <section id="problem" className="bg-black text-white pt-28 pb-16 border-t border-white/10">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-[#EAB34B]" aria-hidden="true" />
                The problem
              </span>
            </div>

            <div className="lg:col-span-8 space-y-8">
              <h2 className="heading-editorial text-[clamp(36px,5vw,68px)] leading-[1.06] text-white">
                Court work is slow because information is scattered.
              </h2>

              <a
                href="#how-it-works"
                className="inline-block rounded-full border border-white/30 px-6 py-2.5 text-sm font-medium text-white hover:border-white transition-colors"
              >
                See how it works
              </a>

              <div className="border-t border-white/15 pt-8 space-y-5 max-w-2xl text-base text-slate-300 leading-relaxed">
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

      {/* 2B. COURTROOM ILLUSTRATION (ss1 placement: pure vector isometric SVG on #000000) */}
      <section className="bg-black text-white pb-28">
        <div className="mx-auto max-w-[1200px] px-6">
          <IsometricCourtroom />
        </div>
      </section>

      {/* 3. HOW A CASE FLOWS (black vertical timeline + workflow UI previews) */}
      <section id="how-it-works" className="bg-black text-white py-28 border-t border-white/10">
        <div className="mx-auto max-w-[1320px] px-6 space-y-20">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EAB34B]" aria-hidden="true" />
              How a case flows
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,60px)] leading-[1.06] text-white">
              Five steps from registration to citizen update.
            </h2>
          </div>

          <div className="relative border-l border-white/15 pl-8 sm:pl-12 space-y-20">
            {WORKFLOW_STEPS.map((step, index) => (
              <div
                key={step.title}
                className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
              >
                <span
                  className="absolute -left-[37px] sm:-left-[53px] top-2 h-2.5 w-2.5 rounded-full bg-[#EAB34B]"
                  aria-hidden="true"
                />
                <div className="lg:col-span-5 space-y-3">
                  <h3 className="heading-editorial text-2xl sm:text-3xl text-white">
                    {step.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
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

      {/* 4. NUMBERS STAIRCASE (black hatch columns + gold top border) */}
      <section id="metrics" className="bg-black text-white py-28 border-t border-white/10">
        <div className="mx-auto max-w-[1320px] px-6 space-y-16">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EAB34B]" aria-hidden="true" />
              Measured status
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,60px)] leading-[1.06] text-white">
              Prototype scope and test measurements.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
            {PROJECT_METRICS.map((metric, idx) => (
              <div
                key={metric.id}
                className={`bg-hatch-dark border-t-2 border-[#EAB34B] p-6 min-h-[200px] flex flex-col justify-between ${STAIRCASE_OFFSETS[idx] ?? ''}`}
              >
                <p className="heading-editorial text-4xl sm:text-5xl text-white">
                  {formatMetricValue(metric.value)}
                </p>
                <p className="mt-6 text-sm text-slate-300">{metric.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. BARRIERS / FOUR FRICTIONS (ss2 placement: crisp white 1px bordered grid right after Numbers) */}
      <section className="bg-white text-[#111111] py-28">
        <div className="mx-auto max-w-[1320px] px-6 space-y-12">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-black/5 px-4 py-1.5 text-xs font-medium text-[#111111]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EAB34B]" aria-hidden="true" />
              Barriers in daily court work
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,58px)] leading-[1.06] text-[#111111] max-w-2xl">
              Four frictions across the case lifecycle.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-black/15">
            {FRICTIONS.map((item) => {
              const Illustration = item.illustration;
              return (
                <div
                  key={item.title}
                  className="flex flex-col justify-between border-r border-b border-black/15 bg-white"
                >
                  <div>
                    <div className="h-48 w-full overflow-hidden border-b border-black/10">
                      <SafeImage
                        src={item.photoSrc}
                        alt={item.photoAlt}
                        className="h-full w-full object-cover"
                        fallback={Illustration ? <Illustration /> : undefined}
                      />
                    </div>

                    <div className="p-7 pb-0">
                      <h3 className="heading-editorial text-2xl text-[#111111]">{item.title}</h3>
                      <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="p-7 pt-6">
                    <a
                      href="#how-it-works"
                      className="text-sm font-medium text-[#111111] underline underline-offset-4 hover:text-[#B45309] transition-colors"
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

      {/* 6. HOW WE KEEP IT SAFE (black editorial 3-column) */}
      <section id="safety" className="bg-black text-white py-28 border-t border-white/10">
        <div className="mx-auto max-w-[1320px] px-6 space-y-16">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EAB34B]" aria-hidden="true" />
              How we keep it safe
            </span>
            <h2 className="heading-editorial text-[clamp(34px,4.5vw,60px)] leading-[1.06] text-white">
              Access rules and human review stay in charge.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {SAFETY_PILLARS.map((pillar) => (
              <div key={pillar.title} className="space-y-4 border-t border-white/20 pt-6">
                <span className="block text-3xl font-serif leading-none text-[#EAB34B]" aria-hidden="true">
                  “
                </span>
                <h3 className="heading-editorial text-2xl text-white">{pillar.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. CTA BAND (warm charcoal #21201D block inside black) */}
      <section className="bg-black py-24 border-t border-white/10">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="bg-[#21201D] px-8 py-14 sm:px-14 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
            <div className="space-y-2">
              <h2 className="heading-editorial text-3xl sm:text-5xl text-white">
                Try the prototype.
              </h2>
              <p className="text-sm text-slate-300">
                Sign in with your platform account or accept a Court Admin invitation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to={workspaceHref}
                className="rounded-full bg-white px-7 py-3 text-sm font-medium text-black hover:bg-slate-200 transition-colors"
              >
                Open workspace
              </Link>
              <Link
                to="/accept-invitation"
                className="rounded-full border border-white/30 px-7 py-3 text-sm font-medium text-white hover:border-white transition-colors"
              >
                Accept invitation
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FOOTER (black) */}
      <footer className="border-t border-white/10 bg-black py-16">
        <div className="mx-auto max-w-[1320px] px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <CourtLogo variant="dark" className="h-10 w-auto" />
            <nav className="flex flex-wrap gap-8 text-sm text-slate-300" aria-label="Footer">
              <a href="#problem" className="hover:text-white transition-colors">
                The problem
              </a>
              <a href="#how-it-works" className="hover:text-white transition-colors">
                How it works
              </a>
              <a href="#metrics" className="hover:text-white transition-colors">
                Metrics
              </a>
              <Link to={workspaceHref} className="hover:text-white transition-colors">
                Open workspace
              </Link>
            </nav>
          </div>

          <p className="border-t border-white/10 pt-8 text-xs text-slate-400">
            COURT AI is an independent educational prototype. Not an official court deployment.
          </p>
        </div>
      </footer>
    </div>
  );
}
