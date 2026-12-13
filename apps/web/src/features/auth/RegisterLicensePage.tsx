import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthSplitLayout } from '../../components/AuthSplitLayout';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, TextInput } from '../../components/FormField';
import { SegmentedKeyInput } from '../../components/SegmentedKeyInput';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';

export function RegisterLicensePage() {
  const [searchParams] = useSearchParams();
  const { registerWithLicense } = useAuth();
  const navigate = useNavigate();

  const [licenseKey, setLicenseKey] = useState(searchParams.get('key') ?? '');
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
    const normalizedKey = licenseKey.replace(/[^A-Za-z0-9]/g, '');

    if (!name.trim() || name.trim().length < 2) {
      errors.name = 'Please enter your full name.';
    }
    if (!email.trim()) {
      errors.email = 'Please enter your invited email address.';
    }
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (normalizedKey.length !== 16) {
      errors.licenseKey = 'Please enter the full 16-character license key.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const user = await registerWithLicense({
        licenseKey: licenseKey.trim(),
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (user.role === 'COURT_STAFF') {
        navigate('/court-staff/dashboard', { replace: true });
      } else if (user.role === 'JUDGE') {
        navigate('/judge/dashboard', { replace: true });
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
        setFormError('Unable to complete registration. Please verify your license key and details.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Register with License Key"
      subtitle="Enter your court-issued 16-character license key to activate your Judge or Court Staff account."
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

        <FormField label="Full Name" htmlFor="license-name" error={fieldErrors.name}>
          <TextInput
            id="license-name"
            type="text"
            placeholder="e.g. Justice Meera Nair"
            value={name}
            hasError={Boolean(fieldErrors.name)}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <FormField label="Invited Email" htmlFor="license-email" error={fieldErrors.email}>
          <TextInput
            id="license-email"
            type="email"
            placeholder="judge@court.gov.example"
            value={email}
            hasError={Boolean(fieldErrors.email)}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="license-password"
          error={fieldErrors.password}
          hint="Minimum 8 characters"
        >
          <TextInput
            id="license-password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={password}
            hasError={Boolean(fieldErrors.password)}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>

        <FormField
          label="License Key"
          htmlFor="license-key-0"
          error={fieldErrors.licenseKey}
          hint="Format: XXXX-XXXX-XXXX-XXXX (paste or type)"
        >
          <SegmentedKeyInput
            idPrefix="license-key"
            value={licenseKey}
            hasError={Boolean(fieldErrors.licenseKey)}
            onChange={setLicenseKey}
          />
        </FormField>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-[8px] bg-[#D4574A] px-4 py-3 text-sm font-semibold text-[#FFF8F0] hover:bg-[#E36B5D] disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? 'Activating account...' : 'Activate account'}
        </button>
      </form>
    </AuthSplitLayout>
  );
}
