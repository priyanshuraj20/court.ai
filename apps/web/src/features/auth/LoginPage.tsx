import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthSplitLayout } from '../../components/AuthSplitLayout';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, TextInput } from '../../components/FormField';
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
        <div className="space-y-1.5">
          <p>
            Have a Court Admin invitation?{' '}
            <Link to="/accept-invitation" className="font-medium text-blue-600 hover:underline">
              Accept invitation
            </Link>
          </p>
          <p>
            Have a Judge or Court Staff license key?{' '}
            <Link to="/register/license" className="font-medium text-blue-600 hover:underline">
              Register with license key
            </Link>
          </p>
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
            placeholder="you@court.gov.example"
            value={email}
            hasError={Boolean(fieldErrors.email)}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField label="Password" htmlFor="login-password" error={fieldErrors.password}>
          <TextInput
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            hasError={Boolean(fieldErrors.password)}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-full bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-[#21201D] disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthSplitLayout>
  );
}
