import { useState } from 'react';

interface Hotspot {
  id: string;
  label: string;
  shortName: string;
  role: string;
  detail: string;
  top: string;
  left: string;
}

const HOTSPOTS: Hotspot[] = [
  {
    id: 'judge',
    label: '01',
    shortName: 'Judge',
    role: 'Judge Bench',
    detail: 'Reviews assigned cases, hearing audio, timestamped transcripts, and cited summaries.',
    top: '34%',
    left: '37%',
  },
  {
    id: 'staff',
    label: '02',
    shortName: 'Staff',
    role: 'Court Staff Desk',
    detail: 'Registers cases, schedules hearings, updates timelines, and uploads private PDFs.',
    top: '51%',
    left: '43%',
  },
  {
    id: 'archive',
    label: '03',
    shortName: 'Archive',
    role: 'Case Archive & OCR',
    detail: 'Extracts text and OCRs scanned bundles while preserving exact page numbers.',
    top: '44%',
    left: '64%',
  },
  {
    id: 'citizen',
    label: '04',
    shortName: 'Litigant',
    role: 'Litigant Gallery',
    detail: 'Receives public-safe case status, next hearing dates, and plain-language explanations.',
    top: '74%',
    left: '55%',
  },
];

export function IsometricCourtroom() {
  const [activeId, setActiveId] = useState<string>('judge');
  const active = HOTSPOTS.find((h) => h.id === activeId) ?? HOTSPOTS[0]!;

  return (
    <div className="space-y-6">
      <div className="relative mx-auto max-w-[960px] overflow-hidden bg-black">
        <img
          src="/photos/courtroom-isometric.jpg"
          alt="3D isometric courtroom illustration showing the Judge bench, Court Staff desks, Lawyers at podiums, filing cabinets, and public gallery"
          className="w-full h-auto object-contain select-none brightness-105 contrast-115"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 76% 74% at 50% 50%, black 56%, transparent 98%)',
            maskImage:
              'radial-gradient(ellipse 76% 74% at 50% 50%, black 56%, transparent 98%)',
          }}
        />

        {/* Interactive hotspot pins positioned on the 3D courtroom stations */}
        {HOTSPOTS.map((spot) => {
          const isSelected = spot.id === activeId;
          return (
            <button
              key={spot.id}
              type="button"
              onClick={() => setActiveId(spot.id)}
              onMouseEnter={() => setActiveId(spot.id)}
              aria-label={`${spot.role}: ${spot.detail}`}
              style={{ top: spot.top, left: spot.left }}
              className="absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none"
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-black text-[11px] font-semibold transition-transform ${
                  isSelected
                    ? 'scale-115 bg-[var(--accent)] text-[var(--text)] shadow-[0_0_24px_rgba(212,87,74,0.85)]'
                    : 'bg-[var(--accent)]/85 text-[var(--text)] hover:scale-110 hover:bg-[var(--accent-hover)]'
                }`}
              >
                {spot.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive station caption bar */}
      <div className="mx-auto max-w-4xl border-t border-[var(--border)] pt-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--text)]">
            {active.label}
          </span>
          <div>
            <p className="text-sm font-medium text-[var(--text)]">{active.role}</p>
            <p className="text-xs text-[var(--text-muted)]">{active.detail}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {HOTSPOTS.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => setActiveId(spot.id)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                spot.id === activeId
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-medium'
                  : 'border border-[var(--border-light)] text-[var(--text-muted)] hover:border-[var(--text)]'
              }`}
            >
              {spot.shortName}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
