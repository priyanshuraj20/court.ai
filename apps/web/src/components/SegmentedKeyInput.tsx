import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { useFormTheme } from './FormField';

interface SegmentedKeyInputProps {
  idPrefix?: string;
  value: string;
  hasError?: boolean;
  onChange: (formattedValue: string) => void;
}

const SEGMENT_COUNT = 4;
const SEGMENT_LENGTH = 4;

function sanitizeAlnum(input: string): string {
  return input.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, SEGMENT_COUNT * SEGMENT_LENGTH);
}

function splitSegments(raw: string): [string, string, string, string] {
  const clean = sanitizeAlnum(raw);
  return [
    clean.slice(0, 4),
    clean.slice(4, 8),
    clean.slice(8, 12),
    clean.slice(12, 16),
  ];
}

function joinSegments(segments: string[]): string {
  const clean = segments.join('').slice(0, 16);
  const parts: string[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    parts.push(clean.slice(i, i + 4));
  }
  return parts.join('-');
}

export function SegmentedKeyInput({
  idPrefix = 'license-key',
  value,
  hasError = false,
  onChange,
}: SegmentedKeyInputProps) {
  const isDark = useFormTheme() === 'dark';
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const segments = splitSegments(value);

  const handleSegmentChange = (index: number, nextRaw: string) => {
    const clean = nextRaw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (clean.length > SEGMENT_LENGTH) {
      const full = sanitizeAlnum(clean);
      onChange(joinSegments(splitSegments(full)));
      const targetIdx = Math.min(Math.floor(full.length / 4), SEGMENT_COUNT - 1);
      refs.current[targetIdx]?.focus();
      return;
    }

    const updated = [...segments];
    updated[index] = clean.slice(0, SEGMENT_LENGTH);
    onChange(joinSegments(updated));

    if (clean.length === SEGMENT_LENGTH && index < SEGMENT_COUNT - 1) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && (segments[index] ?? '').length === 0 && index > 0) {
      e.preventDefault();
      refs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    const clean = sanitizeAlnum(pasted);
    if (!clean) return;
    e.preventDefault();
    onChange(joinSegments(splitSegments(clean)));
    const targetIdx = Math.min(Math.floor((clean.length - 1) / 4), SEGMENT_COUNT - 1);
    refs.current[targetIdx]?.focus();
  };

  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="16-character license key">
      {segments.map((segment, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          id={`${idPrefix}-${index}`}
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={SEGMENT_LENGTH}
          value={segment}
          placeholder="XXXX"
          aria-label={`License key segment ${index + 1}`}
          onChange={(e) => handleSegmentChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          className={
            isDark
              ? `w-full h-11 rounded-[8px] border bg-[#2F261E] px-2.5 text-center font-mono text-sm font-medium uppercase tracking-widest text-[#FFF8F0] placeholder:text-[#9A8D79] focus:outline-none focus:ring-[3px] transition-colors ${
                  hasError
                    ? 'border-[#D4574A] focus:border-[#D4574A] focus:ring-[rgba(212,87,74,0.30)]'
                    : 'border-[#5A4C3D] hover:border-[#7A6A57] focus:border-[#D4574A] focus:ring-[rgba(212,87,74,0.30)]'
                }`
              : `w-full rounded-lg border bg-white px-2.5 py-2 text-center font-mono text-sm font-medium uppercase tracking-widest text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 ${
                  hasError
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-200'
                }`
          }
        />
      ))}
    </div>
  );
}
