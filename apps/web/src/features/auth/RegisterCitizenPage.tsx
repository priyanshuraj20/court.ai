import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AuthSessionDTO, LanguageCode } from '@court-ai/shared-types';
import { AuthSplitLayout } from '../../components/AuthSplitLayout';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, TextInput } from '../../components/FormField';
import { ApiClientError, apiRequest } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';

export function RegisterCitizenPage() {
  const { applySession } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>('en');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = 'Full name is required.';
    if (!email.trim()) errors.email = 'Valid email is required.';
    if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const res = await apiRequest<AuthSessionDTO>('/auth/register/citizen', {
        method: 'POST',
        skipAuthRefresh: true,
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          preferredLanguage,
        }),
      });
      applySession(res.data);
      navigate('/citizen/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        const mapped: Record<string, string> = {};
        for (const d of err.details ?? []) {
          if (d.field) mapped[d.field] = d.message;
        }
        setFieldErrors(mapped);
        setFormError(err.message);
      } else {
        setFormError('Unable to create citizen account.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Citizen Sign up"
      subtitle="Track public cases, receive updates, and get plain-language explanations of your court orders."
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#D4574A] hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        {formError ? <ErrorBanner message={formError} /> : null}

        <FormField label="Full Name" htmlFor="cit-name" error={fieldErrors.name}>
          <TextInput
            id="cit-name"
            placeholder="Asha Verma"
            value={name}
            hasError={Boolean(fieldErrors.name)}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <FormField label="Email" htmlFor="cit-email" error={fieldErrors.email}>
          <TextInput
            id="cit-email"
            type="email"
            placeholder="asha@example.com"
            value={email}
            hasError={Boolean(fieldErrors.email)}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField label="Password" htmlFor="cit-password" error={fieldErrors.password}>
          <TextInput
            id="cit-password"
            type="password"
            placeholder="Minimum 8 characters"
            value={password}
            hasError={Boolean(fieldErrors.password)}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>

        <FormField label="Preferred Language" htmlFor="cit-lang">
          <select
            id="cit-lang"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
            className="h-12 w-full rounded-lg border border-[#5A4C3D] bg-[#2F261E] px-3 text-sm text-[#FFF8F0] focus:border-[#D4574A] focus:outline-none"
          >
            <option value="en">English</option>
            <option value="hi">Hindi (हिन्दी)</option>
          </select>
        </FormField>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 h-11 w-full rounded-lg bg-[#D4574A] text-sm font-semibold text-[#FFF8F0] transition hover:bg-[#E36B5D] disabled:opacity-60"
        >
          {isSubmitting ? 'Creating account...' : 'Create Citizen Account'}
        </button>
      </form>
    </AuthSplitLayout>
  );
}
