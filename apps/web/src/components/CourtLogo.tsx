export function CourtLogo({ variant = 'light' }: { variant?: 'light' | 'dark' }) {
  const textColor = variant === 'dark' ? 'text-white' : 'text-slate-900';
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${textColor}`}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="24" height="24" rx="5" stroke="currentColor" strokeWidth="2" />
        <path d="M14 7V21M9 11H19M8 21H20" stroke="#EAB34B" strokeWidth="2" strokeLinecap="round" />
        <circle cx="9.5" cy="14.5" r="1.5" fill="currentColor" />
        <circle cx="18.5" cy="14.5" r="1.5" fill="currentColor" />
      </svg>
      <span className="text-lg font-semibold tracking-tight">court ai</span>
    </div>
  );
}
