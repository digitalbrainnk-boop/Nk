// Emblème : un cadre vertical 9:16 surmonté d'un clap de cinéma.
export function Logo({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-or" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f1d197" />
          <stop offset="1" stopColor="#c8954a" />
        </linearGradient>
      </defs>
      {/* clap */}
      <g transform="rotate(-12 20 14)">
        <rect x="17" y="8" width="30" height="7" rx="1.5" fill="url(#logo-or)" />
        <path d="M22 8l-3 7M29 8l-3 7M36 8l-3 7M43 8l-3 7" stroke="#09090b" strokeWidth="2.2" />
      </g>
      {/* cadre vertical */}
      <rect x="19" y="17" width="26" height="40" rx="5" fill="none" stroke="url(#logo-or)" strokeWidth="3" />
      {/* lecture */}
      <path d="M28.5 30.5v13l11-6.5z" fill="url(#logo-or)" />
    </svg>
  );
}
