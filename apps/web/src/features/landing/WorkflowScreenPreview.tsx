import { useState } from 'react';

export interface WorkflowPreviewProps {
  stepIndex: number;
  screenSrc: string;
  screenAlt: string;
}

const PREVIEW_ROWS = [
  {
    badge: 'Case Registry • Sample',
    title: 'WP(C) / 2048 / 2026 — Mehta vs. Municipal Board',
    lines: ['Status: Listed for Hearing', 'Assigned Judge: Hon. R. Sharma', 'Next Hearing: 18 Dec 2026 • Courtroom 4'],
  },
  {
    badge: 'OCR & Indexing • Sample',
    title: 'Petition_Bundle_2048.pdf (24 pages)',
    lines: ['Page 1–18: Selectable text extracted', 'Page 19–24: OCR complete (eng+hin)', 'Qdrant Status: Ready for retrieval'],
  },
  {
    badge: 'Transcript Draft • Sample',
    title: 'Hearing Audio — 12 Dec 2026 (14m 20s)',
    lines: ['[00:02:14] Speaker 1 (Tentative): Matter called for preliminary reply...', '[00:04:50] Speaker 2 (Tentative): Copy of notice placed at page 12...', 'Review State: Draft — Pending Judicial Review'],
  },
  {
    badge: 'Cited Q&A • Sample',
    title: 'Q: What deadline was granted for the counter-affidavit?',
    lines: ['Answer: Four weeks from 12 Dec 2026 to file the reply affidavit.', 'Citation: Order_12Dec.pdf • Page 3, Paragraph 4', 'Grounding: Verified against retrieved chunk'],
  },
  {
    badge: 'Citizen Explanation • Sample',
    title: 'Plain-Language Summary (Informational Only)',
    lines: ['What happened: The court directed the respondent to submit written reply within 4 weeks.', 'Next date: 18 Dec 2026 (listed for completion of pleadings).', 'Note: Original court order remains authoritative.'],
  },
];

export function WorkflowScreenPreview({ stepIndex, screenSrc, screenAlt }: WorkflowPreviewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const preview = PREVIEW_ROWS[stepIndex] ?? PREVIEW_ROWS[0]!;

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5 bg-[var(--bg)]">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-light)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-light)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-light)]" />
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">{preview.badge}</span>
      </div>

      {!imgFailed ? (
        <img
          src={screenSrc}
          alt={screenAlt}
          onError={() => setImgFailed(true)}
          className="aspect-[16/9] w-full object-cover"
        />
      ) : (
        <div className="p-6 sm:p-8 space-y-4 bg-[var(--surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <p className="text-sm font-medium text-[var(--text)]">{preview.title}</p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] border border-[var(--border)] px-2.5 py-0.5 text-[11px] text-[var(--text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              Preview
            </span>
          </div>
          <div className="space-y-2.5">
            {preview.lines.map((line) => (
              <div
                key={line}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]"
              >
                {line}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
