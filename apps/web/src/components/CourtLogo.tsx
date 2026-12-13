export function CourtLogo({
  variant = 'light',
  className = '',
}: {
  variant?: 'light' | 'dark';
  className?: string;
}) {
  const src =
    variant === 'dark'
      ? '/brand/court-ai-mark-ivory-on-dark.svg'
      : '/brand/court-ai-mark-on-light.svg';
  const textColor = variant === 'dark' ? 'text-white' : 'text-[#111111]';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img src={src} alt="COURT AI mark" className="h-8 w-8 shrink-0 object-contain" />
      <span className={`heading-editorial text-lg tracking-[-0.02em] ${textColor}`}>
        court ai
      </span>
    </div>
  );
}
