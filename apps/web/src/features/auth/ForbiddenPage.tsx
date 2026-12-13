import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CourtLogo } from '../../components/CourtLogo';
import { useAuth } from '../../lib/auth-context';

export function ForbiddenPage() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] p-6">
      <div className="max-w-md w-full rounded-xl border border-black/10 bg-white p-8 text-center space-y-5">
        <div className="flex justify-center">
          <CourtLogo variant="light" />
        </div>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="heading-editorial text-2xl text-[#111111]">Access Denied</h1>
        <p className="text-sm text-slate-600">
          Your current role ({user?.role ?? 'Guest'}) does not have permission to access this
          section.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to="/login"
            className="rounded-full border border-black/15 px-5 py-2 text-sm font-medium text-[#111111] hover:bg-slate-50"
          >
            Back to Login
          </Link>
          {user ? (
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white hover:bg-[#21201D]"
            >
              Sign out
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function PortalPendingPage() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] p-6">
      <div className="max-w-md w-full rounded-xl border border-black/10 bg-white p-8 text-center space-y-5">
        <div className="flex justify-center">
          <CourtLogo variant="light" />
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-black/5 px-3.5 py-1 text-xs font-medium text-[#111111]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          Account Active
        </span>
        <h1 className="heading-editorial text-2xl text-[#111111]">Welcome, {user?.name}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          You are signed in as <span className="font-medium text-[#111111]">{user?.role}</span>
          {user?.courtName ? ` for ${user.courtName}` : ''}. That role workspace will be unlocked
          in the next sequential implementation milestone.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to="/"
            className="rounded-full border border-black/15 px-5 py-2 text-sm font-medium text-[#111111] hover:bg-slate-50"
          >
            Public Home
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white hover:bg-[#21201D]"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
