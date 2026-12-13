import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import type { CreateLicenseResponseDTO, LicenseRole } from '@court-ai/shared-types';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, SelectInput, TextInput } from '../../components/FormField';
import { Modal } from '../../components/Modals';
import { ApiClientError } from '../../lib/api-client';
import { createLicense } from './api';

interface IssueLicenseModalProps {
  open: boolean;
  defaultRole?: LicenseRole;
  lockRole?: boolean;
  onClose: () => void;
  onCreated: (created: CreateLicenseResponseDTO) => void;
}

export function IssueLicenseModal({
  open,
  defaultRole = 'JUDGE',
  lockRole = false,
  onClose,
  onCreated,
}: IssueLicenseModalProps) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<LicenseRole>(defaultRole);
  const [email, setEmail] = useState('');
  const [expiresInHours, setExpiresInHours] = useState('72');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setRole(defaultRole);
    setFieldErrors({});
    setFormError(null);
  }, [open, defaultRole]);

  const mutation = useMutation({
    mutationFn: createLicense,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['court-admin'] });
      setEmail('');
      setExpiresInHours('72');
      setFieldErrors({});
      setFormError(null);
      onCreated(created);
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        const mapped: Record<string, string> = {};
        for (const d of err.details ?? []) {
          if (d.field) mapped[d.field] = d.message;
        }
        setFieldErrors(mapped);
        setFormError(err.message);
      } else {
        setFormError('Unable to issue license key.');
      }
    },
  });

  const activeRole = lockRole ? defaultRole : role;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};
    if (!email.trim()) {
      errors.email = 'Please enter the recipient email address.';
    }
    const hours = Number(expiresInHours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 336) {
      errors.expiresInHours = 'Expiry must be between 1 and 336 hours.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    mutation.mutate({
      role: activeRole,
      intendedEmail: email.trim(),
      expiresInHours: hours,
    });
  };

  return (
    <Modal
      open={open}
      title={activeRole === 'JUDGE' ? 'Issue Judge License Key' : 'Issue Court Staff License Key'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? <ErrorBanner message={formError} /> : null}

        <FormField label="Target Role" htmlFor="license-role">
          <SelectInput
            id="license-role"
            value={activeRole}
            disabled={lockRole}
            onChange={(e) => setRole(e.target.value as LicenseRole)}
          >
            <option value="JUDGE">Judge</option>
            <option value="COURT_STAFF">Court Staff</option>
          </SelectInput>
        </FormField>

        <FormField label="Recipient Email" htmlFor="license-email" error={fieldErrors.email}>
          <TextInput
            id="license-email"
            type="email"
            placeholder={
              activeRole === 'JUDGE' ? 'judge@court.gov.example' : 'staff@court.gov.example'
            }
            value={email}
            hasError={Boolean(fieldErrors.email)}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField
          label="Expires In (hours)"
          htmlFor="license-expiry"
          error={fieldErrors.expiresInHours}
          hint="Between 1 and 336 hours (default 72h)"
        >
          <TextInput
            id="license-expiry"
            type="number"
            min={1}
            max={336}
            value={expiresInHours}
            hasError={Boolean(fieldErrors.expiresInHours)}
            onChange={(e) => setExpiresInHours(e.target.value)}
          />
        </FormField>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-black/15 bg-white px-5 py-2 text-sm font-medium text-[#111111] hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white hover:bg-[#21201D] disabled:opacity-50"
          >
            {mutation.isPending ? 'Issuing...' : 'Issue License Key'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
