import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthSplitLayout } from '../../components/AuthSplitLayout';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, TextInput } from '../../components/FormField';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const { acceptInvitation } = useAuth();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};
    if (!name.trim() || name.trim().length < 2) errors.name = 'Please enter your full name.';
    if (!email.trim()) errors.email = 'Please enter your invited email address.';
    if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
    if (token.trim().length < 16) errors.token = 'Please enter a valid invitation token.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const user = await acceptInvitation({
        token: token.trim(),
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (user.role === 'COURT_ADMIN') {
        navigate('/court-admin/dashboard', { replace: true });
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
        setFormError('Unable to accept invitation. Please check your details.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Accept Court Admin Invitation"
      subtitle="Enter your details and one-time invitation token to activate your Court Admin account."
      footer={
        <p>
          Already registered?{' '}
          <Link to="/login" className="font-medium text-[#E8897D] hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        {formError ? <ErrorBanner message={formError} /> : null}

        <FormField label="Full Name" htmlFor="invite-name" error={fieldErrors.name}>
          <TextInput
            id="invite-name"
            type="text"
            placeholder="e.g. Asha Verma"
            value={name}
            hasError={Boolean(fieldErrors.name)}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <FormField label="Invited Email" htmlFor="invite-email" error={fieldErrors.email}>
          <TextInput
            id="invite-email"
            type="email"
            placeholder="admin@court.gov.example"
            value={email}
            hasError={Boolean(fieldErrors.email)}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="invite-password"
          error={fieldErrors.password}
          hint="Minimum 8 characters"
        >
          <TextInput
            id="invite-password"
            type="password"
            placeholder="Create a strong password"
            value={password}
            hasError={Boolean(fieldErrors.password)}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>

        <FormField label="Invitation Token" htmlFor="invite-token" error={fieldErrors.token}>
          <TextInput
            id="invite-token"
            type="text"
            className="font-mono text-xs"
            placeholder="Paste one-time invitation token"
            value={token}
            hasError={Boolean(fieldErrors.token)}
            onChange={(e) => setToken(e.target.value)}
          />
        </FormField>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-[8px] bg-[#D4574A] px-4 py-3 text-sm font-semibold text-[#FFF8F0] hover:bg-[#E36B5D] disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? 'Activating account...' : 'Accept Invitation'}
        </button>
      </form>
    </AuthSplitLayout>
  );
}
