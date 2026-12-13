import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthSplitLayout } from '../../components/AuthSplitLayout';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, TextInput } from '../../components/FormField';
import { DEMO_ACCOUNTS } from '../../config/demoAccounts';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const showDemoAccounts = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};
    if (!email.trim()) errors.email = 'Please enter your email.';
    if (!password) errors.password = 'Please enter your password.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const user = await login({ email: email.trim(), password });
      if (user.role === 'SUPER_ADMIN') {
        navigate('/super-admin/dashboard', { replace: true });
      } else if (user.role === 'COURT_ADMIN') {
        navigate('/court-admin/dashboard', { replace: true });
      } else if (user.role === 'COURT_STAFF') {
        navigate('/court-staff/dashboard', { replace: true });
      } else if (user.role === 'JUDGE') {
        navigate('/judge/dashboard', { replace: true });
      } else if (user.role === 'LAWYER') {
        navigate('/lawyer/dashboard', { replace: true });
      } else if (user.role === 'CITIZEN') {
        navigate('/citizen/dashboard', { replace: true });
      } else {
        navigate('/portal-pending', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        const mapped: Record<string, string> = {};
        for (const d of err.details ?? []) {
          if (d.field) mapped[d.field] = d.message;
        }
        setFieldErrors(mapped);
        setFormError(err.message);
      } else {
        setFormError('Unable to sign in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Sign in"
      subtitle="Welcome to COURT AI. Enter your credentials to access your workspace."
      footer={
        <div className="border-t border-[#3A3026] pt-4 space-y-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#3A3026] bg-[#1A140F] px-3.5 py-2.5">
              <div>
                <span className="block font-mono text-[10px] uppercase tracking-widest text-[#B9AE9A]">
                  COURT ADMIN
                </span>
                <span className="text-xs text-[#E6DCC8]">Have an invitation?</span>
              </div>
              <Link
                to="/accept-invitation"
                className="shrink-0 text-xs font-medium text-[#E8897D] hover:text-[#FFF8F0] hover:underline focus:outline-none focus:underline"
              >
                Accept invitation →
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#3A3026] bg-[#1A140F] px-3.5 py-2.5">
              <div>
                <span className="block font-mono text-[10px] uppercase tracking-widest text-[#B9AE9A]">
                  JUDGE / COURT STAFF
                </span>
                <span className="text-xs text-[#E6DCC8]">Have a license key?</span>
              </div>
              <Link
                to="/register/license"
                className="shrink-0 text-xs font-medium text-[#E8897D] hover:text-[#FFF8F0] hover:underline focus:outline-none focus:underline"
              >
                Register with license key →
              </Link>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#B9AE9A]">
              New to COURT AI?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Link
                to="/register/lawyer"
                className="flex items-center justify-center rounded-[8px] border border-[#3A3026] bg-[#1A140F]/70 px-3 py-2 text-xs font-medium text-[#E08A7E] hover:border-[#D4574A]/70 hover:text-[#FFF8F0] focus:outline-none focus:ring-2 focus:ring-[#D4574A]/35 transition-colors"
              >
                Register as Lawyer →
              </Link>
              <Link
                to="/register/citizen"
                className="flex items-center justify-center rounded-[8px] border border-[#3A3026] bg-[#1A140F]/70 px-3 py-2 text-xs font-medium text-[#E08A7E] hover:border-[#D4574A]/70 hover:text-[#FFF8F0] focus:outline-none focus:ring-2 focus:ring-[#D4574A]/35 transition-colors"
              >
                Create Citizen Account →
              </Link>
            </div>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? <ErrorBanner message={formError} /> : null}

        <FormField label="Email" htmlFor="login-email" error={fieldErrors.email}>
          <TextInput
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email address"
            value={email}
            hasError={Boolean(fieldErrors.email)}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField label="Password" htmlFor="login-password" error={fieldErrors.password}>
          <div className="relative">
            <TextInput
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              hasError={Boolean(fieldErrors.password)}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-3.5 text-[#CFC4B0] hover:text-[#FFF8F0] transition-colors"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </FormField>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-[8px] bg-[#D4574A] px-4 py-3 text-sm font-semibold text-[#FFF8F0] hover:bg-[#E36B5D] disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>

        {showDemoAccounts ? (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setDemoOpen((prev) => !prev)}
              aria-expanded={demoOpen}
              className="text-xs font-medium text-[#B9AE9A] hover:text-[#F3ECDD] transition-colors"
            >
              Demo accounts {demoOpen ? '−' : '+'}
            </button>

            {demoOpen ? (
              <div className="mt-2.5 divide-y divide-[#2A221B] rounded-[8px] border border-[#2A221B] bg-[#0D0A08]">
                {DEMO_ACCOUNTS.map((account) => (
                  <div
                    key={account.role}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#F3ECDD]">{account.role}</p>
                      <p className="truncate text-[#B9AE9A]">{account.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(account.email);
                        setPassword(account.password);
                        setFieldErrors({});
                        setFormError(null);
                      }}
                      className="shrink-0 rounded border border-[#3A3026] px-2.5 py-1 text-xs font-medium text-[#E08A7E] hover:border-[#D4574A] hover:text-[#FFF8F0] transition-colors"
                    >
                      Fill
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </form>
    </AuthSplitLayout>
  );
}
