import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AuthSessionDTO } from '@court-ai/shared-types';
import { AuthSplitLayout } from '../../components/AuthSplitLayout';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, TextInput } from '../../components/FormField';
import { ApiClientError, apiRequest } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';

export function RegisterLawyerPage() {
  const { applySession } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [enrolmentNumber, setEnrolmentNumber] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = 'Full name is required.';
    if (!email.trim()) errors.email = 'Valid email is required.';
    if (enrolmentNumber.trim().length < 3) {
      errors.enrolmentNumber = 'Bar Council enrolment number is required.';
    }
    if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const res = await apiRequest<AuthSessionDTO>('/auth/register/lawyer', {
        method: 'POST',
        skipAuthRefresh: true,
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          enrolmentNumber: enrolmentNumber.trim().toUpperCase(),
          password,
        }),
      });
      applySession(res.data);
      navigate('/lawyer/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        const mapped: Record<string, string> = {};
        for (const d of err.details ?? []) {
          if (d.field) mapped[d.field] = d.message;
        }
        setFieldErrors(mapped);
        setFormError(err.message);
      } else {
        setFormError('Unable to register lawyer account.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Lawyer Registration"
      subtitle="Register with your Bar Council enrolment number. Access activates after Super Admin verification."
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

        <FormField label="Full Name" htmlFor="lawyer-name" error={fieldErrors.name}>
          <TextInput
            id="lawyer-name"
            placeholder="Adv. Priya Nair"
            value={name}
            hasError={Boolean(fieldErrors.name)}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <FormField label="Email" htmlFor="lawyer-email" error={fieldErrors.email}>
          <TextInput
            id="lawyer-email"
            type="email"
            placeholder="advocate@chambers.example"
            value={email}
            hasError={Boolean(fieldErrors.email)}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField
          label="Bar Council Enrolment Number"
          htmlFor="lawyer-enrolment"
          error={fieldErrors.enrolmentNumber}
        >
          <TextInput
            id="lawyer-enrolment"
            placeholder="KAR/1234/2021"
            value={enrolmentNumber}
            hasError={Boolean(fieldErrors.enrolmentNumber)}
            onChange={(e) => setEnrolmentNumber(e.target.value)}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="lawyer-password"
          error={fieldErrors.password}
          hint="Minimum 8 characters"
        >
          <TextInput
            id="lawyer-password"
            type="password"
            placeholder="Create a strong password"
            value={password}
            hasError={Boolean(fieldErrors.password)}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-[8px] bg-[#D4574A] px-4 py-3 text-sm font-semibold text-[#FFF8F0] hover:bg-[#E36B5D] disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? 'Registering...' : 'Register as Lawyer'}
        </button>
      </form>
    </AuthSplitLayout>
  );
}
