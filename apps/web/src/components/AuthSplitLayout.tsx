import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CourtLogo } from './CourtLogo';

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthSplitLayout({ title, subtitle, children, footer }: AuthSplitLayoutProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg)] flex flex-col justify-between">
      {/* Full-bleed hero background photo with dark warm-black overlay for legibility */}
      <div className="absolute inset-0">
        <img
          src="/photos/hero-court.jpg"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{ backgroundColor: 'rgba(13, 10, 8, 0.72)' }}
        />
      </div>

      {/* Top bar */}
      <div className="relative z-10 mx-auto w-full max-w-[1320px] flex items-center justify-between px-6 py-6 sm:px-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(243,236,221,0.28)] bg-[rgba(13,10,8,0.55)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[rgba(243,236,221,0.65)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
        <div className="lg:hidden">
          <CourtLogo variant="dark" className="h-9 w-auto" />
        </div>
      </div>

      {/* Main centered split: white auth card + larger brand/description side */}
      <div className="relative z-10 mx-auto w-full max-w-[1160px] flex-1 flex items-center px-6 py-8 sm:px-12">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left / Center-Left: Solid white card so form text and inputs are always 100% readable */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-md rounded-2xl bg-white p-8 sm:p-10 shadow-2xl border border-black/10">
              <div className="mb-7">
                <span className="inline-flex items-center gap-2 rounded-full bg-black/5 px-3.5 py-1 text-xs font-medium text-[#111111] mb-4">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  Educational Prototype
                </span>
                <h1 className="heading-editorial text-3xl sm:text-4xl text-[#111111]">{title}</h1>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{subtitle}</p>
              </div>

              {children}

              {footer ? <div className="mt-6 text-sm text-[#5B6577]">{footer}</div> : null}
            </div>
          </div>

          {/* Right: Larger brand logo + legible description over dark-tinted photo */}
          <aside className="hidden lg:flex lg:col-span-6 flex-col items-center justify-center text-center px-6">
            <div
              className="max-w-md space-y-6 rounded-2xl border border-[rgba(243,236,221,0.16)] bg-[rgba(13,10,8,0.52)] px-10 py-12"
              style={{ textShadow: '0 2px 20px rgba(0, 0, 0, 0.7)' }}
            >
              <div className="flex justify-center">
                <CourtLogo variant="dark" className="h-20 w-auto" />
              </div>
              <p className="text-base text-[var(--text)] leading-relaxed">
                Role-based judicial workflow, controlled document intelligence, and transparent case
                administration.
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* Footer note */}
      <div className="relative z-10 mx-auto w-full max-w-[1320px] px-6 py-5 sm:px-12">
        <p className="text-xs text-[#D8CDB8]" style={{ textShadow: '0 1px 12px rgba(0, 0, 0, 0.75)' }}>
          COURT AI — Judicial workflow prototype
        </p>
      </div>
    </div>
  );
}
