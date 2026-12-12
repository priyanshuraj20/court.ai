type BadgeTone = 'active' | 'inactive' | 'pending' | 'accepted' | 'expired' | 'revoked';

const TONE_CLASSES: Record<BadgeTone, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  expired: 'bg-slate-100 text-slate-600 border-slate-200',
  revoked: 'bg-red-50 text-red-700 border-red-200',
};

export function StatusBadge({ status }: { status: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${TONE_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}
