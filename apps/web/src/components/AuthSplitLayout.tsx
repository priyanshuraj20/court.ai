import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CourtLogo } from './CourtLogo';
import { FormThemeProvider } from './FormField';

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
      <div className="relative z-10 mx-auto w-full max-w-[1320px] flex items-center justify-between px-6 py-4 sm:px-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6DCC8] hover:text-[#FFF8F0] transition-colors"
          style={{ textShadow: '0 1px 12px rgba(0, 0, 0, 0.7)' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
        <div className="lg:hidden">
          <CourtLogo variant="dark" className="h-9 w-auto" />
        </div>
      </div>

      {/* Main centered split: warm-dark auth card + clean vertically-centered brand/description */}
      <div className="relative z-10 mx-auto w-full max-w-[1160px] flex-1 flex items-center px-6 py-3 sm:px-12">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left: Dark scrim + fully opaque surface card */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="w-full max-w-md rounded-[14px] bg-[rgba(13,10,8,0.45)] p-1">
              <div
                className="auth-dark-card w-full rounded-[12px] bg-[#231C16] border border-[#4A3E32] p-6 sm:p-7 text-[#F3ECDD]"
                style={{ boxShadow: '0 30px 80px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(243, 236, 221, 0.04)' }}
              >
                <div className="mb-4">
                  <h1 className="heading-editorial text-2xl sm:text-3xl text-[#FFF8F0]">{title}</h1>
                  <p className="mt-1.5 text-sm text-[#CFC4B0] leading-relaxed">{subtitle}</p>
                </div>

                <FormThemeProvider theme="dark">{children}</FormThemeProvider>

                {footer ? <div className="mt-4 text-sm text-[#CFC4B0]">{footer}</div> : null}
              </div>
            </div>
          </div>

          {/* Right: Logo and brand positioning vertically centered, no box or border */}
          <aside className="hidden lg:flex lg:col-span-6 flex-col justify-center items-start text-left lg:pl-10">
            <div
              className="max-w-md space-y-4"
              style={{ textShadow: '0 2px 20px rgba(0, 0, 0, 0.7)' }}
            >
              <CourtLogo variant="dark" className="h-10 w-auto" />
              <h2 className="heading-editorial text-2xl sm:text-3xl text-[#FFF8F0] leading-tight">
                One workspace. Connected court workflows.
              </h2>
              <p className="text-sm sm:text-base text-[#E6DCC8] leading-relaxed">
                Manage case records, explore legal documents and review hearing transcripts with AI
                assistance, controlled access and human oversight.
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* Footer note */}
      <div className="relative z-10 mx-auto w-full max-w-[1320px] px-6 py-3 sm:px-12">
        <p className="text-xs text-[#E6DCC8]" style={{ textShadow: '0 1px 12px rgba(0, 0, 0, 0.7)' }}>
          Independent legal-tech project · Not an official court system
        </p>
      </div>
    </div>
  );
}
