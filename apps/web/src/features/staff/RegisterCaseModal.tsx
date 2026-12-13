import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { CaseDTO, CaseType, CaseVisibility } from '@court-ai/shared-types';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, SelectInput, TextInput } from '../../components/FormField';
import { Modal } from '../../components/Modals';
import { ApiClientError } from '../../lib/api-client';
import { createCase, fetchCourtJudges } from './api';

interface RegisterCaseModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (created: CaseDTO) => void;
}

const CASE_TYPES: CaseType[] = ['CIVIL', 'CRIMINAL', 'WRIT', 'FAMILY', 'COMMERCIAL', 'OTHER'];

export function RegisterCaseModal({ open, onClose, onCreated }: RegisterCaseModalProps) {
  const queryClient = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();

  const [caseNumber, setCaseNumber] = useState('');
  const [caseType, setCaseType] = useState<CaseType>('CIVIL');
  const [year, setYear] = useState(String(currentYear));
  const [title, setTitle] = useState('');
  const [filingDate, setFilingDate] = useState(today);
  const [visibility, setVisibility] = useState<CaseVisibility>('restricted');
  const [assignedJudgeId, setAssignedJudgeId] = useState('');
  const [petitioner, setPetitioner] = useState('');
  const [respondent, setRespondent] = useState('');
  const [petitionerAdvocate, setPetitionerAdvocate] = useState('');
  const [respondentAdvocate, setRespondentAdvocate] = useState('');
  const [publicPartiesSummary, setPublicPartiesSummary] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const judgesQuery = useQuery({
    queryKey: ['staff', 'judges'],
    queryFn: fetchCourtJudges,
    enabled: open,
  });

  const mutation = useMutation({
    mutationFn: () =>
      createCase(
        {
          caseNumber: caseNumber.trim() || undefined,
          year: Number(year),
          caseType,
          title: title.trim(),
          filingDate,
          visibility,
          assignedJudgeId: assignedJudgeId || null,
          parties: {
            petitioner: petitioner.trim(),
            respondent: respondent.trim(),
            petitionerAdvocate: petitionerAdvocate.trim() || undefined,
            respondentAdvocate: respondentAdvocate.trim() || undefined,
          },
          publicPartiesSummary: publicPartiesSummary.trim() || null,
        },
        idempotencyKey,
      ),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      setCaseNumber('');
      setTitle('');
      setPetitioner('');
      setRespondent('');
      setPetitionerAdvocate('');
      setRespondentAdvocate('');
      setPublicPartiesSummary('');
      setAssignedJudgeId('');
      setIdempotencyKey(crypto.randomUUID());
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
        setFormError('Unable to register case.');
      }
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};
    if (!title.trim() || title.trim().length < 3) errors.title = 'Case title is required.';
    if (!petitioner.trim() || petitioner.trim().length < 2) {
      errors['parties.petitioner'] = 'Petitioner / Plaintiff is required.';
    }
    if (!respondent.trim() || respondent.trim().length < 2) {
      errors['parties.respondent'] = 'Respondent / Defendant is required.';
    }
    const yr = Number(year);
    if (!Number.isInteger(yr) || yr < 1950 || yr > 2100) {
      errors.year = 'Enter a valid year.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    mutation.mutate();
  };

  return (
    <Modal open={open} title="Register New Case" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1" noValidate>
        {formError ? <ErrorBanner message={formError} /> : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Case Type" htmlFor="case-type">
            <SelectInput
              id="case-type"
              value={caseType}
              onChange={(e) => setCaseType(e.target.value as CaseType)}
            >
              {CASE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Year" htmlFor="case-year" error={fieldErrors.year}>
            <TextInput
              id="case-year"
              type="number"
              value={year}
              hasError={Boolean(fieldErrors.year)}
              onChange={(e) => setYear(e.target.value)}
            />
          </FormField>
        </div>

        <FormField
          label="Case Number (optional)"
          htmlFor="case-number"
          error={fieldErrors.caseNumber}
          hint="Leave blank to auto-generate {COURT_CODE}/{TYPE}/{YEAR}/{SEQ}"
        >
          <TextInput
            id="case-number"
            placeholder="Auto-generated if left blank"
            value={caseNumber}
            hasError={Boolean(fieldErrors.caseNumber)}
            onChange={(e) => setCaseNumber(e.target.value)}
          />
        </FormField>

        <FormField label="Case Title" htmlFor="case-title" error={fieldErrors.title}>
          <TextInput
            id="case-title"
            placeholder="e.g. Ramesh Kumar v. State of Karnataka"
            value={title}
            hasError={Boolean(fieldErrors.title)}
            onChange={(e) => setTitle(e.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Filing Date" htmlFor="case-filing-date" error={fieldErrors.filingDate}>
            <TextInput
              id="case-filing-date"
              type="date"
              value={filingDate}
              onChange={(e) => setFilingDate(e.target.value)}
            />
          </FormField>

          <FormField label="Visibility" htmlFor="case-visibility">
            <SelectInput
              id="case-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as CaseVisibility)}
            >
              <option value="restricted">Restricted (Default)</option>
              <option value="public">Public-Safe</option>
            </SelectInput>
          </FormField>
        </div>

        <FormField label="Assign Judge (optional)" htmlFor="case-judge">
          <SelectInput
            id="case-judge"
            value={assignedJudgeId}
            onChange={(e) => setAssignedJudgeId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {(judgesQuery.data ?? []).map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.email})
              </option>
            ))}
          </SelectInput>
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField
            label="Petitioner / Plaintiff"
            htmlFor="case-petitioner"
            error={fieldErrors['parties.petitioner']}
          >
            <TextInput
              id="case-petitioner"
              value={petitioner}
              hasError={Boolean(fieldErrors['parties.petitioner'])}
              onChange={(e) => setPetitioner(e.target.value)}
            />
          </FormField>
          <FormField
            label="Respondent / Defendant"
            htmlFor="case-respondent"
            error={fieldErrors['parties.respondent']}
          >
            <TextInput
              id="case-respondent"
              value={respondent}
              hasError={Boolean(fieldErrors['parties.respondent'])}
              onChange={(e) => setRespondent(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Petitioner Advocate (optional)" htmlFor="case-pet-adv">
            <TextInput
              id="case-pet-adv"
              value={petitionerAdvocate}
              onChange={(e) => setPetitionerAdvocate(e.target.value)}
            />
          </FormField>
          <FormField label="Respondent Advocate (optional)" htmlFor="case-resp-adv">
            <TextInput
              id="case-resp-adv"
              value={respondentAdvocate}
              onChange={(e) => setRespondentAdvocate(e.target.value)}
            />
          </FormField>
        </div>

        {visibility === 'public' ? (
          <FormField label="Public Parties Summary (optional)" htmlFor="case-public-summary">
            <TextInput
              id="case-public-summary"
              placeholder="e.g. R. Kumar vs State"
              value={publicPartiesSummary}
              onChange={(e) => setPublicPartiesSummary(e.target.value)}
            />
          </FormField>
        ) : null}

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
            {mutation.isPending ? 'Registering...' : 'Register Case'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
