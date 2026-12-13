import { AlertCircle } from 'lucide-react';
import {
  createContext,
  useContext,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

const FormThemeContext = createContext<'light' | 'dark'>('light');

export function FormThemeProvider({
  theme,
  children,
}: {
  theme: 'light' | 'dark';
  children: ReactNode;
}) {
  return <FormThemeContext.Provider value={theme}>{children}</FormThemeContext.Provider>;
}

export function useFormTheme(): 'light' | 'dark' {
  return useContext(FormThemeContext);
}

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
  const isDark = useContext(FormThemeContext) === 'dark';
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className={`block font-medium ${isDark ? 'text-[15px] text-[#F3ECDD]' : 'text-sm text-slate-800'}`}
      >
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p className={`text-xs ${isDark ? 'text-[#B9AE9A]' : 'text-slate-500'}`}>{hint}</p>
      ) : null}
      {error ? (
        <p
          className={`flex items-center gap-1.5 text-xs font-medium ${
            isDark ? 'text-[#E8897D]' : 'text-red-600'
          }`}
          role="alert"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

const baseInputClass =
  'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors';

const darkInputClass =
  'w-full h-11 rounded-[8px] border bg-[#2F261E] px-3.5 text-sm text-[#FFF8F0] placeholder:text-[#9A8D79] focus:outline-none focus:ring-[3px] transition-colors';

export function TextInput({
  hasError,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) {
  const isDark = useContext(FormThemeContext) === 'dark';
  if (isDark) {
    const darkBorder = hasError
      ? 'border-[#D4574A] focus:border-[#D4574A] focus:ring-[rgba(212,87,74,0.30)]'
      : 'border-[#5A4C3D] hover:border-[#7A6A57] focus:border-[#D4574A] focus:ring-[rgba(212,87,74,0.30)]';
    return <input className={`${darkInputClass} ${darkBorder} ${className}`} {...props} />;
  }
  const borderClass = hasError
    ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
    : 'border-black/15 focus:border-black focus:ring-black/10';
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
    : 'border-black/15 focus:border-black focus:ring-black/10';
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
    : 'border-black/15 focus:border-black focus:ring-black/10';
  return <textarea className={`${baseInputClass} ${borderClass} ${className}`} {...props} />;
}
