import { Check, Copy, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { EmailDeliveryStatusDTO } from '@court-ai/shared-types';

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 id="modal-title" className="text-base font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  isDestructive = false,
  isSubmitting = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  isDestructive?: boolean;
  isSubmitting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <p className="text-sm text-slate-600">{description}</p>
      <div className="mt-6 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="rounded-full border border-black/15 bg-white px-5 py-2 text-sm font-medium text-[#111111] hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSubmitting}
          className={`rounded-full px-5 py-2 text-sm font-medium text-white disabled:opacity-50 ${
            isDestructive ? 'bg-red-600 hover:bg-red-700' : 'bg-black hover:bg-[#21201D]'
          }`}
        >
          {isSubmitting ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function OneTimeSecretModal({
  open,
  title,
  warning,
  token,
  shareUrl,
  linkLabel = 'Invitation Link',
  tokenLabel = 'Raw One-Time Token',
  emailDelivery,
  recipientEmail,
  onClose,
}: {
  open: boolean;
  title: string;
  warning: string;
  token: string;
  shareUrl: string;
  linkLabel?: string;
  tokenLabel?: string;
  emailDelivery?: EmailDeliveryStatusDTO;
  recipientEmail?: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<'token' | 'url' | null>(null);

  const handleCopy = async (text: string, type: 'token' | 'url') => {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div className="space-y-4">
        {emailDelivery?.sent ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            Onboarding email sent{recipientEmail ? ` to ${recipientEmail}` : ''} via SMTP
            (Nodemailer). You can also copy the link or credential below if needed.
          </div>
        ) : null}

        {emailDelivery?.queued && !emailDelivery?.sent ? (
          <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
            Onboarding email queued for background delivery
            {recipientEmail ? ` to ${recipientEmail}` : ''}. You can also copy the link or
            credential below.
          </div>
        ) : null}

        {emailDelivery &&
        !emailDelivery.sent &&
        !emailDelivery.queued &&
        emailDelivery.provider !== 'disabled' ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
            Email could not be delivered{recipientEmail ? ` to ${recipientEmail}` : ''}:{' '}
            {emailDelivery.reason ?? 'Delivery rejected'}. Use the link below manually.
          </div>
        ) : null}

        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {warning}
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-600">{linkLabel}</span>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={shareUrl}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800"
            />
            <button
              type="button"
              onClick={() => void handleCopy(shareUrl, 'url')}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copied === 'url' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied === 'url' ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-600">{tokenLabel}</span>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={token}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800"
            />
            <button
              type="button"
              onClick={() => void handleCopy(token, 'token')}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copied === 'token' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied === 'token' ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white hover:bg-[#21201D]"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
