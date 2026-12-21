// Drapeaux nationaux (formes géométriques simples) pour les badges d'épaule et les onglets.

export function Drapeau({ pays, className, titre }: { pays: string; className?: string; titre?: string }) {
  const t = titre ?? NOMS[pays] ?? pays;
  if (pays === 'bf') {
    return (
      <svg viewBox="0 0 30 20" className={className} role="img" aria-label={t}>
        <rect width="30" height="10" fill="#ef2b2d" />
        <rect y="10" width="30" height="10" fill="#009e49" />
        <path d="M15 5.6l1.03 3.17h3.33l-2.7 1.96 1.03 3.17L15 11.94l-2.7 1.96 1.03-3.17-2.7-1.96h3.33z" fill="#fcd116" />
      </svg>
    );
  }
  if (pays === 'mali') {
    return (
      <svg viewBox="0 0 30 20" className={className} role="img" aria-label={t}>
        <rect width="10" height="20" fill="#14b53a" />
        <rect x="10" width="10" height="20" fill="#fcd116" />
        <rect x="20" width="10" height="20" fill="#ce1126" />
      </svg>
    );
  }
  if (pays === 'niger') {
    return (
      <svg viewBox="0 0 30 20" className={className} role="img" aria-label={t}>
        <rect width="30" height="6.67" fill="#e05206" />
        <rect y="6.67" width="30" height="6.67" fill="#fff" />
        <rect y="13.33" width="30" height="6.67" fill="#0db02b" />
        <circle cx="15" cy="10" r="2.2" fill="#e05206" />
      </svg>
    );
  }
  if (pays === 'soudan') {
    return (
      <svg viewBox="0 0 30 20" className={className} role="img" aria-label={t}>
        <rect width="30" height="6.67" fill="#d21034" />
        <rect y="6.67" width="30" height="6.67" fill="#fff" />
        <rect y="13.33" width="30" height="6.67" fill="#000" />
        <path d="M0 0L10 10L0 20z" fill="#007229" />
      </svg>
    );
  }
  return null;
}

const NOMS: Record<string, string> = { bf: 'Drapeau du Burkina Faso', mali: 'Drapeau du Mali', niger: 'Drapeau du Niger', soudan: 'Drapeau du Soudan' };
