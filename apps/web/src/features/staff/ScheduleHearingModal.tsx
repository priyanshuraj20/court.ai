import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import type { CaseVisibility, HearingDTO } from '@court-ai/shared-types';
import { ErrorBanner } from '../../components/FeedbackStates';
import { FormField, SelectInput, TextInput } from '../../components/FormField';
import { Modal } from '../../components/Modals';
import { ApiClientError } from '../../lib/api-client';
import { createHearing, fetchCases, fetchCourtJudges, updateHearing } from './api';

interface ScheduleHearingModalProps {
  open: boolean;
  fixedCaseId?: string;
  rescheduleFrom?: HearingDTO | null;
  onClose: () => void;
  onSaved: (hearing: HearingDTO) => void;
}

function toLocalDateTimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 60 * 60 * 1000);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function ScheduleHearingModal({
  open,
  fixedCaseId,
  rescheduleFrom,
  onClose,
  onSaved,
}: ScheduleHearingModalProps) {
  const queryClient = useQueryClient();
  const isReschedule = Boolean(rescheduleFrom);

  const [caseId, setCaseId] = useState(fixedCaseId ?? rescheduleFrom?.caseId ?? '');
  const [judgeId, setJudgeId] = useState(rescheduleFrom?.judgeId ?? '');
  const [scheduledLocal, setScheduledLocal] = useState(() =>
    toLocalDateTimeInput(rescheduleFrom?.scheduledAt),
  );
  const [courtroom, setCourtroom] = useState(rescheduleFrom?.courtroom ?? 'Courtroom 1');
  const [purpose, setPurpose] = useState(rescheduleFrom?.purpose ?? '');
  const [visibility, setVisibility] = useState<CaseVisibility>(
    rescheduleFrom?.visibility ?? 'restricted',
  );
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCaseId(fixedCaseId ?? rescheduleFrom?.caseId ?? '');
    setJudgeId(rescheduleFrom?.judgeId ?? '');
    setScheduledLocal(toLocalDateTimeInput(rescheduleFrom?.scheduledAt));
    setCourtroom(rescheduleFrom?.courtroom ?? 'Courtroom 1');
    setPurpose(rescheduleFrom?.purpose ?? '');
    setVisibility(rescheduleFrom?.visibility ?? 'restricted');
    setFormError(null);
  }, [open, fixedCaseId, rescheduleFrom]);

  const judgesQuery = useQuery({
    queryKey: ['staff', 'judges'],
    queryFn: fetchCourtJudges,
    enabled: open,
  });

  const casesQuery = useQuery({
    queryKey: ['staff', 'cases', 'picker'],
    queryFn: () => fetchCases({ page: 1, pageSize: 50 }),
    enabled: open && !fixedCaseId && !rescheduleFrom,
  });

  const mutation = useMutation({
    mutationFn: () => {
      const iso = new Date(scheduledLocal).toISOString();
      if (rescheduleFrom) {
        return updateHearing(rescheduleFrom.id, {
          judgeId,
          scheduledAt: iso,
          courtroom: courtroom.trim(),
          purpose: purpose.trim(),
          visibility,
          status: 'rescheduled',
        });
      }
      return createHearing({
        caseId: fixedCaseId || caseId,
        judgeId,
        scheduledAt: iso,
        courtroom: courtroom.trim(),
        purpose: purpose.trim(),
        visibility,
      });
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      setFormError(null);
      onSaved(saved);
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to schedule hearing.');
      }
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const activeCaseId = fixedCaseId || rescheduleFrom?.caseId || caseId;
    if (!activeCaseId) {
      setFormError('Please select a case.');
      return;
    }
    if (!judgeId) {
      setFormError('Please select an active Judge from this court.');
      return;
    }
    if (!purpose.trim() || purpose.trim().length < 3) {
      setFormError('Hearing purpose is required.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Modal
      open={open}
      title={isReschedule ? 'Reschedule Hearing' : 'Schedule Hearing'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? <ErrorBanner message={formError} /> : null}

        {!fixedCaseId && !rescheduleFrom ? (
          <FormField label="Case" htmlFor="hearing-case">
            <SelectInput
              id="hearing-case"
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
            >
              <option value="">Select a case...</option>
              {(casesQuery.data?.data ?? [])
                .filter((c) => c.status !== 'disposed')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.caseNumber} — {c.title}
                  </option>
                ))}
            </SelectInput>
          </FormField>
        ) : null}

        <FormField
          label="Presiding Judge"
          htmlFor="hearing-judge"
          hint="Scheduling enforces a ±30 minute buffer per Judge (cancelled hearings excluded)"
        >
          <SelectInput
            id="hearing-judge"
            value={judgeId}
            onChange={(e) => setJudgeId(e.target.value)}
          >
            <option value="">Select a Judge...</option>
            {(judgesQuery.data ?? []).map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.email})
              </option>
            ))}
          </SelectInput>
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Date & Time" htmlFor="hearing-datetime">
            <TextInput
              id="hearing-datetime"
              type="datetime-local"
              value={scheduledLocal}
              onChange={(e) => setScheduledLocal(e.target.value)}
            />
          </FormField>

          <FormField label="Courtroom" htmlFor="hearing-room">
            <TextInput
              id="hearing-room"
              value={courtroom}
              onChange={(e) => setCourtroom(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Purpose" htmlFor="hearing-purpose">
          <TextInput
            id="hearing-purpose"
            placeholder="e.g. Framing of issues / Arguments"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        </FormField>

        <FormField label="Visibility" htmlFor="hearing-visibility">
          <SelectInput
            id="hearing-visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as CaseVisibility)}
          >
            <option value="restricted">Restricted</option>
            <option value="public">Public-Safe</option>
          </SelectInput>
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
            {mutation.isPending ? 'Saving...' : isReschedule ? 'Reschedule' : 'Schedule Hearing'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
