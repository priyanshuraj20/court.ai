import { AlertCircle } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface BaseFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  children,
}: BaseFieldProps & { children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-xs text-slate-500">{hint}</p> : null}
      {error ? (
        <p className="flex items-center gap-1.5 text-xs font-medium text-red-600" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

const baseInputClass =
  'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors';

export function TextInput({
  hasError,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) {
  const borderClass = hasError
    ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-200';
  return <input className={`${baseInputClass} ${borderClass} ${className}`} {...props} />;
}

export function SelectInput({
  hasError,
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }) {
  const borderClass = hasError
    ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-200';
  return (
    <select className={`${baseInputClass} ${borderClass} ${className}`} {...props}>
      {children}
    </select>
  );
}

export function TextAreaInput({
  hasError,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }) {
  const borderClass = hasError
    ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-200';
  return <textarea className={`${baseInputClass} ${borderClass} ${className}`} {...props} />;
}
