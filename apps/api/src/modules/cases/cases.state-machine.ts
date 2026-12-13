import type { CaseStatus } from '@court-ai/shared-types';

export const ALLOWED_CASE_TRANSITIONS: Record<CaseStatus, readonly CaseStatus[]> = {
  filed: ['scrutiny', 'listed', 'adjourned'],
  scrutiny: ['listed', 'adjourned', 'disposed'],
  listed: ['heard', 'adjourned', 'disposed'],
  heard: ['order_reserved', 'listed', 'adjourned', 'disposed'],
  order_reserved: ['disposed', 'listed', 'adjourned'],
  adjourned: ['listed', 'heard', 'scrutiny', 'disposed'],
  disposed: [],
};

export function isValidCaseTransition(from: CaseStatus, to: CaseStatus): boolean {
  if (from === to) return false;
  return ALLOWED_CASE_TRANSITIONS[from].includes(to);
}
