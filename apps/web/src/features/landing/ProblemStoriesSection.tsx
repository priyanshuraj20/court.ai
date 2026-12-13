import type { ReactNode } from 'react';

interface ProblemStory {
  num: string;
  problemTitle: string;
  problemCopy: string;
  solutionTitle: string;
  solutionCopy: string;
  renderVisual: () => ReactNode;
}

function FragmentedRecordsVisual() {
  return (
    <div
      className="relative overflow-hidden border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
      aria-hidden="true"
    >
      <div className="grid grid-cols-1 sm:grid-cols-11 gap-4 items-center">
        <div className="sm:col-span-5 space-y-2.5">
          <div className="border border-[var(--border-light)] bg-[var(--bg)]/80 px-3.5 py-2.5 -rotate-1 transition-transform duration-300 group-hover:rotate-0">
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
              Register Desk
            </span>
            <span className="text-xs text-[var(--text)]">Case filing & parties</span>
          </div>
          <div className="border border-[var(--border-light)] bg-[var(--bg)]/80 px-3.5 py-2.5 translate-x-2 rotate-1 transition-transform duration-300 group-hover:translate-x-0 group-hover:rotate-0">
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
              Cause List
            </span>
            <span className="text-xs text-[var(--text)]">Hearing dates & room</span>
          </div>
          <div className="border border-[var(--border-light)] bg-[var(--bg)]/80 px-3.5 py-2.5 -rotate-1 transition-transform duration-300 group-hover:rotate-0">
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
              Order Log
            </span>
            <span className="text-xs text-[var(--text)]">Status & adjournments</span>
          </div>
        </div>

        <div className="sm:col-span-1 flex items-center justify-center">
          <svg className="h-6 w-6 text-[var(--accent)] rotate-90 sm:rotate-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </div>

        <div className="sm:col-span-5 border border-[var(--accent)]/50 bg-[var(--bg)] p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <span className="font-mono text-[11px] text-[var(--accent)]">CASE TIMELINE</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          </div>
          <div className="border-l border-[var(--accent)]/60 pl-3 space-y-2.5 text-xs">
            <div>
              <span className="block text-[var(--text)] font-medium">Case Registered</span>
              <span className="text-[11px] text-[var(--text-muted)]">Unique number assigned</span>
            </div>
            <div>
              <span className="block text-[var(--text)] font-medium">Hearing Scheduled</span>
              <span className="text-[11px] text-[var(--text-muted)]">Judge & courtroom linked</span>
            </div>
            <div>
              <span className="block text-[var(--text)] font-medium">Status Updated</span>
              <span className="text-[11px] text-[var(--text-muted)]">Auditable event recorded</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PaperDocsVisual() {
  return (
    <div
      className="relative overflow-hidden border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
      aria-hidden="true"
    >
      <div className="grid grid-cols-1 sm:grid-cols-11 gap-4 items-center">
        <div className="sm:col-span-5 border border-[var(--border-light)] bg-[var(--bg)]/70 p-4 space-y-2.5 opacity-80">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
              Scanned PDF
            </span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">42 pages</span>
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="h-2 w-4/5 bg-[var(--border-light)]/50" />
            <div className="h-2 w-full bg-[var(--border-light)]/40" />
            <div className="h-2 w-3/4 bg-[var(--border-light)]/40" />
            <div className="h-2 w-5/6 bg-[var(--border-light)]/30" />
            <div className="h-2 w-2/3 bg-[var(--border-light)]/30" />
          </div>
        </div>

        <div className="sm:col-span-1 flex items-center justify-center">
          <svg className="h-6 w-6 text-[var(--accent)] rotate-90 sm:rotate-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </div>

        <div className="sm:col-span-5 border border-[var(--accent)]/50 bg-[var(--bg)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] text-[var(--accent)]">INDEXED PASSAGE</span>
            <span className="border border-[var(--accent)]/40 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text)]">
              Page 14
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            &ldquo;...respondent directed to file reply affidavit before{' '}
            <span className="bg-[var(--accent)]/25 px-1 text-[var(--text)]">next listed date</span>
            ...&rdquo;
          </p>
          <div className="flex items-center gap-2 pt-1 font-mono text-[10px] text-[var(--text-muted)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            Text Extracted + Page Citation Ready
          </div>
        </div>
      </div>
    </div>
  );
}

function AudioTranscriptVisual() {
  const bars = [22, 42, 30, 64, 48, 76, 36, 58, 40, 70, 28, 52, 66, 34, 44, 24];
  return (
    <div
      className="relative overflow-hidden border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
      aria-hidden="true"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between border border-[var(--border-light)] bg-[var(--bg)]/80 px-4 py-3">
          <div className="flex items-center gap-1.5 h-10">
            {bars.map((h, i) => (
              <span
                key={i}
                className="w-1 rounded-full bg-[var(--accent)]/75"
                style={{ height: `${Math.round((h / 80) * 34)}px` }}
              />
            ))}
          </div>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">AUDIO</span>
        </div>

        <div className="flex justify-center">
          <svg className="h-5 w-5 text-[var(--accent)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M12 5v14M6 13l6 6 6-6" />
          </svg>
        </div>

        <div className="border border-[var(--accent)]/50 bg-[var(--bg)] p-4 space-y-2.5 text-xs">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-2">
            <div>
              <span className="font-mono text-[11px] text-[var(--accent)]">00:01:12</span>
              <span className="ml-2 font-mono text-[10px] text-[var(--text-muted)]">
                SPEAKER_00 (Editable)
              </span>
              <p className="mt-1 text-[var(--text)]">Counsel submits chronology of filings.</p>
            </div>
            <span className="shrink-0 border border-[var(--border-light)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              Draft
            </span>
          </div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] text-[var(--accent)]">00:02:05</span>
              <span className="ml-2 font-mono text-[10px] text-[var(--text-muted)]">
                Judge (Manual label)
              </span>
              <p className="mt-1 text-[var(--text)]">Matter listed for arguments next week.</p>
            </div>
            <span className="shrink-0 border border-[var(--accent)]/50 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text)]">
              Reviewed
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ConnectedWorkflowVisual() {
  const stages = [
    { step: '01', label: 'Register', role: 'Court Staff' },
    { step: '02', label: 'Assign Judge', role: 'Case Scope' },
    { step: '03', label: 'Schedule', role: 'Overlap Check' },
    { step: '04', label: 'Index PDFs', role: 'Private Storage' },
  ];
  return (
    <div
      className="relative overflow-hidden border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
      aria-hidden="true"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
            CONNECTED CASE LIFECYCLE
          </span>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">RBAC Enforced</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stages.map((st, idx) => (
            <div
              key={st.step}
              className="relative border border-[var(--border-light)] bg-[var(--bg)] p-3.5 space-y-1.5"
            >
              <span className="block font-mono text-[10px] text-[var(--accent)]">
                {st.step}
                {idx < stages.length - 1 ? ' →' : ''}
              </span>
              <p className="text-xs font-medium text-[var(--text)]">{st.label}</p>
              <p className="text-[11px] text-[var(--text-muted)]">{st.role}</p>
            </div>
          ))}
        </div>

        <div className="h-1 w-full bg-[var(--border)]">
          <div className="h-full w-full bg-gradient-to-r from-[var(--accent)]/60 via-[var(--accent)] to-[var(--accent)]/60" />
        </div>
      </div>
    </div>
  );
}

function CitizenVisibilityVisual() {
  return (
    <div
      className="relative overflow-hidden border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
      aria-hidden="true"
    >
      <div className="grid grid-cols-1 sm:grid-cols-11 gap-4 items-center">
        <div className="sm:col-span-5 border border-[var(--border-light)] bg-[var(--bg)]/70 p-4 space-y-2 opacity-80">
          <span className="block font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
            Formal Order Text
          </span>
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            &ldquo;Adjourned sine die pending compliance of interlocutory direction u/s 151 CPC...&rdquo;
          </p>
        </div>

        <div className="sm:col-span-1 flex items-center justify-center">
          <svg className="h-6 w-6 text-[var(--accent)] rotate-90 sm:rotate-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </div>

        <div className="sm:col-span-5 border border-[var(--accent)]/50 bg-[var(--bg)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] text-[var(--accent)]">PUBLIC-SAFE VIEW</span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">EN / HI</span>
          </div>
          <p className="text-xs font-medium text-[var(--text)]">
            Plain summary: Next action & hearing date explained clearly.
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Confidential records remain hidden.
          </p>
        </div>
      </div>
    </div>
  );
}

const STORIES: ProblemStory[] = [
  {
    num: '01',
    problemTitle: 'Fragmented case records',
    problemCopy:
      'Case details, filings and hearing schedules live across separate records. Finding the complete history means searching through multiple sources.',
    solutionTitle: 'One connected case registry.',
    solutionCopy: 'Centralised case records, case timelines and hearing management.',
    renderVisual: () => <FragmentedRecordsVisual />,
  },
  {
    num: '02',
    problemTitle: 'Paper-heavy documentation',
    problemCopy:
      'Scanned PDFs and lengthy legal documents make important information difficult to locate. Relevant details remain buried until documents are processed and reviewed.',
    solutionTitle: 'Make documents searchable.',
    solutionCopy: 'Document extraction, OCR support and indexed document search.',
    renderVisual: () => <PaperDocsVisual />,
  },
  {
    num: '03',
    problemTitle: 'Inaccessible hearing records',
    problemCopy:
      'Audio recordings and spoken submissions are difficult to review, search and reference without a reliable transcript.',
    solutionTitle: 'Turn audio into reviewable records.',
    solutionCopy: 'Timestamped transcription, editable transcripts and human review.',
    renderVisual: () => <AudioTranscriptVisual />,
  },
  {
    num: '04',
    problemTitle: 'Disconnected court workflows',
    problemCopy:
      'Case registration, Judge assignment, hearing scheduling and document processing require coordination across multiple activities. Poorly connected workflows create repeated administrative work.',
    solutionTitle: 'Connect the case lifecycle.',
    solutionCopy: 'Integrated case, hearing and document workflows with role-based access.',
    renderVisual: () => <ConnectedWorkflowVisual />,
  },
  {
    num: '05',
    problemTitle: 'Limited citizen visibility',
    problemCopy:
      'Citizens often struggle to locate case progress information or understand formal case updates written in complex legal language.',
    solutionTitle: 'Make permitted information easier to understand.',
    solutionCopy: 'Public-safe case information and accessible explanations.',
    renderVisual: () => <CitizenVisibilityVisual />,
  },
];

export function ProblemStoriesSection() {
  return (
    <section
      id="problem"
      className="bg-[var(--bg)] text-[var(--text)] pt-28 pb-24 border-t border-[var(--border)]"
    >
      <div className="mx-auto max-w-[1320px] px-6 space-y-20">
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
          </div>
        </div>

        <div className="space-y-16 sm:space-y-24">
          {STORIES.map((story, idx) => {
            const visualFirst = idx % 2 === 1;
            return (
              <article
                key={story.num}
                className="group grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center border-t border-[var(--border)] pt-14"
              >
                <div
                  className={`lg:col-span-6 space-y-6 ${
                    visualFirst ? 'lg:order-2' : 'lg:order-1'
                  }`}
                >
                  <div className="flex items-baseline gap-4">
                    <span className="font-mono text-3xl sm:text-4xl font-medium tracking-tight text-[var(--accent)]">
                      {story.num}
                    </span>
                    <span className="h-px flex-1 bg-[var(--border)]" aria-hidden="true" />
                  </div>

                  <div className="space-y-3">
                    <h3 className="heading-editorial text-3xl sm:text-4xl leading-[1.1] text-[var(--text)]">
                      {story.problemTitle}
                    </h3>
                    <p className="text-base text-[var(--text-muted)] leading-relaxed max-w-xl">
                      {story.problemCopy}
                    </p>
                  </div>

                  <div className="border-l-2 border-l-[var(--accent)] bg-[var(--surface)] px-5 py-4 space-y-1">
                    <span className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                      COURT AI solution
                    </span>
                    <p className="text-lg font-medium text-[var(--text)]">{story.solutionTitle}</p>
                    <p className="text-sm text-[var(--text-muted)]">{story.solutionCopy}</p>
                  </div>
                </div>

                <div
                  className={`lg:col-span-6 transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transform-none ${
                    visualFirst ? 'lg:order-1' : 'lg:order-2'
                  }`}
                >
                  {story.renderVisual()}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
