import { useState, type ReactNode } from 'react';

export function LateHearingIllustration() {
  return (
    <svg
      viewBox="0 0 320 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full bg-[#F7F7F5]"
      aria-hidden="true"
    >
      {/* Desk surface */}
      <line x1="24" y1="152" x2="296" y2="152" stroke="#111111" strokeWidth="1.5" />
      {/* Laptop screen */}
      <path d="M84 34H236L222 84H98L84 34Z" fill="#FFFFFF" stroke="#111111" strokeWidth="2" strokeLinejoin="round" />
      {/* Audio waveform inside screen */}
      <path d="M120 60V54M132 64V50M144 68V46M156 62V52M168 68V44M180 64V50M192 60V54M204 58V56" stroke="#D4574A" strokeWidth="3" strokeLinecap="round" />
      {/* Keyboard base */}
      <rect x="92" y="84" width="136" height="58" rx="4" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      <rect x="106" y="94" width="108" height="7" rx="1.5" fill="#D4574A" />
      <rect x="106" y="106" width="84" height="7" rx="1.5" fill="#D4574A" />
      <rect x="195" y="106" width="19" height="7" rx="1.5" fill="#111111" />
      <rect x="132" y="120" width="56" height="12" rx="2" stroke="#111111" strokeWidth="1.5" />
    </svg>
  );
}

export function PaperFilesIllustration() {
  return (
    <svg
      viewBox="0 0 320 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full bg-[#F7F7F5]"
      aria-hidden="true"
    >
      {/* Back stacked sheet */}
      <rect x="116" y="20" width="100" height="128" rx="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1.5" />
      {/* Front document */}
      <rect x="104" y="28" width="100" height="128" rx="3" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      <path d="M120 48H188" stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M120 64H188" stroke="#D4574A" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M120 78H180" stroke="#D4574A" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M120 92H186" stroke="#D4574A" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M120 106H164" stroke="#D4574A" strokeWidth="3.5" strokeLinecap="round" />
      {/* Official stamp circle */}
      <circle cx="174" cy="130" r="12" stroke="#111111" strokeWidth="1.8" />
      <circle cx="174" cy="130" r="5" fill="#D4574A" />
      {/* Left & right hands holding */}
      <path d="M88 86C88 106 94 126 104 132" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
      <path d="M220 86C220 106 214 126 204 132" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CitizensGuessingIllustration() {
  return (
    <svg
      viewBox="0 0 320 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full bg-[#F7F7F5]"
      aria-hidden="true"
    >
      {/* Court order sheet */}
      <rect x="76" y="34" width="108" height="118" rx="3" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      <path d="M94 56H158M94 72H144M94 88H162M94 104H136" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
      {/* Plain-language speech bubble overlapping */}
      <rect x="144" y="54" width="106" height="68" rx="6" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      <path d="M166 122L156 140L184 122" fill="#FFFFFF" stroke="#111111" strokeWidth="2" strokeLinejoin="round" />
      <path d="M164 78H226" stroke="#D4574A" strokeWidth="4" strokeLinecap="round" />
      <path d="M164 96H208" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
      <circle cx="224" cy="96" r="5" fill="#D4574A" />
    </svg>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  placeholderClassName = 'bg-[#141414]',
  fallback,
}: {
  src: string;
  alt: string;
  className?: string;
  placeholderClassName?: string;
  fallback?: ReactNode;
}) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return <div className={`${placeholderClassName} ${className}`} role="img" aria-label={alt} />;
  }

  return <img src={src} alt={alt} onError={() => setHasError(true)} className={className} />;
}
