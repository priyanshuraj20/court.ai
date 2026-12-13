type BadgeTone =
  | 'active'
  | 'inactive'
  | 'pending'
  | 'accepted'
  | 'expired'
  | 'revoked'
  | 'filed'
  | 'scrutiny'
  | 'listed'
  | 'heard'
  | 'order_reserved'
  | 'disposed'
  | 'adjourned'
  | 'scheduled'
  | 'completed'
  | 'cancelled'
  | 'rescheduled'
  | 'uploaded'
  | 'queued'
  | 'processing'
  | 'ready'
  | 'failed'
  | 'needs_review'
  | 'restricted'
  | 'public'
  | 'private'
  | 'case_shared'
  | 'draft'
  | 'reviewed'
  | 'approved'
  | 'rejected'
  | 'edited';

const TONE_CLASSES: Record<BadgeTone, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  disposed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  public: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  scrutiny: 'bg-amber-50 text-amber-800 border-amber-200',
  order_reserved: 'bg-amber-50 text-amber-800 border-amber-200',
  adjourned: 'bg-amber-50 text-amber-800 border-amber-200',
  queued: 'bg-amber-50 text-amber-800 border-amber-200',
  processing: 'bg-blue-50 text-blue-700 border-blue-200',
  listed: 'bg-blue-50 text-blue-700 border-blue-200',
  heard: 'bg-blue-50 text-blue-700 border-blue-200',
  scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  needs_review: 'bg-amber-50 text-amber-800 border-amber-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  expired: 'bg-slate-100 text-slate-600 border-slate-200',
  filed: 'bg-slate-100 text-slate-700 border-slate-200',
  uploaded: 'bg-slate-100 text-slate-700 border-slate-200',
  rescheduled: 'bg-slate-100 text-slate-600 border-slate-200',
  restricted: 'bg-slate-100 text-slate-700 border-slate-200',
  private: 'bg-slate-100 text-slate-700 border-slate-200',
  case_shared: 'bg-blue-50 text-blue-700 border-blue-200',
  revoked: 'bg-red-50 text-red-700 border-red-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  draft: 'bg-amber-50 text-amber-800 border-amber-200',
  edited: 'bg-amber-50 text-amber-800 border-amber-200',
  reviewed: 'bg-blue-50 text-blue-700 border-blue-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

export function StatusBadge({ status }: { status: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${TONE_CLASSES[status]}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}
