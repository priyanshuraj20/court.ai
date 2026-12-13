export function CourtLogo({
  variant = 'light',
  className = '',
}: {
  variant?: 'light' | 'dark';
  className?: string;
}) {
  const src =
    variant === 'dark'
      ? '/court-ai-mark-on-dark.svg'
      : '/brand/court-ai-mark-on-light.svg';
  const textColor = variant === 'dark' ? 'text-[var(--text)]' : 'text-[#111111]';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <img src={src} alt="COURT AI mark" className="h-10 w-10 shrink-0 object-contain" />
      <span className={`heading-editorial text-xl tracking-[-0.02em] ${textColor}`}>
        court ai
      </span>
    </div>
  );
}
