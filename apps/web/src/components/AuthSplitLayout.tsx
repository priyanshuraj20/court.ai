import type { ReactNode } from 'react';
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
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="lg:hidden mb-8">
          <CourtLogo variant="light" />
        </div>
        <div className="w-full max-w-md mx-auto">
          <div className="mb-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 mb-4">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EAB34B]" aria-hidden="true" />
              Educational Prototype
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
          </div>

          {children}

          {footer ? <div className="mt-6 text-sm text-slate-600">{footer}</div> : null}
        </div>
      </div>

      <aside className="hidden lg:flex flex-col items-center justify-center bg-[#0B0B0B] text-white px-12">
        <div className="max-w-sm text-center space-y-4">
          <div className="flex justify-center">
            <CourtLogo variant="dark" />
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
