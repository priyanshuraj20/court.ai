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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6577] hover:text-[#101828] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
          <div className="lg:hidden">
            <CourtLogo variant="light" className="h-8 w-auto" />
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-8">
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

        <p className="text-xs text-slate-400">
          COURT AI — Judicial workflow prototype
        </p>
      </div>

      <aside className="hidden lg:flex flex-col items-center justify-center bg-[var(--bg)] text-[var(--text)] px-12 border-l border-[var(--border)]">
        <div className="max-w-sm text-center space-y-4">
          <div className="flex justify-center">
            <CourtLogo variant="dark" className="h-14 w-auto" />
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Role-based judicial workflow, controlled document intelligence, and transparent case
            administration.
          </p>
        </div>
      </aside>
    </div>
  );
}
