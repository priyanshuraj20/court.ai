export interface MetricItem {
  id: string;
  label: string;
  value: string | number | null;
}

export const PROJECT_METRICS: MetricItem[] = [
  {
    id: 'user-roles',
    label: 'User roles',
    value: 6,
  },
  {
    id: 'build-milestones',
    label: 'Build milestones',
    value: 5,
  },
  {
    id: 'authz-tests',
    label: 'Authorisation tests passing',
    value: '19 of 19',
  },
  {
    id: 'page-citations',
    label: 'Correct page citations',
    value: null,
  },
  {
    id: 'transcript-wer',
    label: 'Transcript word error rate',
    value: null,
  },
];

export function formatMetricValue(value: string | number | null): string {
  if (value === null || value === undefined || value === '') {
    return 'Measuring';
  }
  return String(value);
}
