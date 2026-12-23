// Icônes originales (SVG), dessinées pour le jeu.
import type { SVGProps } from 'react';
import type { EtatVille } from '../campagne/types';

type P = SVGProps<SVGSVGElement> & { titre?: string };

function Base({ titre, children, ...p }: P & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden={titre ? undefined : true} role={titre ? 'img' : undefined} {...p}>
      {titre ? <title>{titre}</title> : null}
      {children}
    </svg>
  );
}

/** Pièce (argent du jeu). */
export const IconePiece = (p: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <circle cx="12" cy="12" r="10" fill="#e2a63b" stroke="#8a5a12" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="6.5" fill="none" stroke="#fbe3a0" strokeWidth="1.4" />
    <path d="M12 8.2l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill="#8a5a12" />
  </svg>
);
/** Diamant. */
export const IconeDiamant = (p: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <path d="M6 3h12l4 6-10 12L2 9z" fill="#5fd0f0" stroke="#1d6f8c" strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M2 9h20M8.5 3L12 21M15.5 3L12 21M6 3l2.5 6L12 3l3.5 6L18 3" fill="none" stroke="#e9fbff" strokeWidth="0.9" strokeLinejoin="round" />
  </svg>
);
export const IconeCoffre = (p: P) => (
  <Base {...p}><path d="M3 10h18v10H3z" /><path d="M3 10V8a4 4 0 014-4h10a4 4 0 014 4v2" /><path d="M10 12h4v3h-4z" /></Base>
);
export const IconeBoutique = (p: P) => (
  <Base {...p}><path d="M4 7h16l-1.5 13h-13z" /><path d="M9 10V6a3 3 0 016 0v4" /></Base>
);
export const IconeTrophee = (p: P) => (
  <Base {...p}><path d="M8 4h8v5a4 4 0 01-8 0z" /><path d="M8 6H4c0 3 2 4 4 4M16 6h4c0 3-2 4-4 4M12 13v4M8 21h8M9 17h6" /></Base>
);
export const IconeAide = (p: P) => (
  <Base {...p}><circle cx="12" cy="12" r="10" /><path d="M9.5 9a2.5 2.5 0 015 .5c0 1.7-2.5 2-2.5 3.5" /><path d="M12 17h.01" /></Base>
);
export const IconeLivre = (p: P) => (
  <Base {...p}><path d="M4 4h6a2 2 0 012 2v14a2 2 0 00-2-2H4z" /><path d="M20 4h-6a2 2 0 00-2 2v14a2 2 0 012-2h6z" /></Base>
);
export const IconeJouer = (p: P) => (
  <Base {...p}><path d="M7 4l13 8-13 8z" /></Base>
);
export const IconeSon = ({ muet, ...p }: P & { muet?: boolean }) => (
  <Base {...p}>
    <path d="M4 9h4l5-4v14l-5-4H4z" />
    {muet ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />}
  </Base>
);
export const IconeSoutien = (p: P) => (
  <Base {...p}><path d="M12 2v6M9 5l3-3 3 3" /><path d="M5 22l3-9h8l3 9" /><path d="M8 13l4-5 4 5" /></Base>
);

export const IconeCible = (p: P) => (
  <Base {...p}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" /></Base>
);
export const IconeBouclier = (p: P) => (
  <Base {...p}><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" /><path d="M12 2v20" /></Base>
);
export const IconeDrapeau = (p: P) => (
  <Base {...p}><path d="M5 22V3" /><path d="M5 4h12l-2.5 4L17 12H5" fill="currentColor" fillOpacity="0.35" /></Base>
);
export const IconeCadenas = (p: P) => (
  <Base {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></Base>
);
export const IconeAlerte = (p: P) => (
  <Base {...p}><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></Base>
);
export const IconeRetour = (p: P) => (
  <Base {...p}><path d="M15 18l-6-6 6-6" /></Base>
);
export const IconeRecentrer = (p: P) => (
  <Base {...p}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /><circle cx="12" cy="12" r="2.5" /></Base>
);
export const IconeLoupe = (p: P) => (
  <Base {...p}><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></Base>
);
export const IconePlus = (p: P) => (
  <Base {...p}><path d="M12 5v14M5 12h14" /></Base>
);
export const IconeMoins = (p: P) => (
  <Base {...p}><path d="M5 12h14" /></Base>
);
export const IconeFermer = (p: P) => (
  <Base {...p}><path d="M6 6l12 12M18 6L6 18" /></Base>
);
export const IconeCamera = (p: P) => (
  <Base {...p}><path d="M4 8h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="4" /></Base>
);
export const IconeRadio = (p: P) => (
  <Base {...p}><rect x="3" y="9" width="18" height="12" rx="2" /><path d="M7 9l10-6" /><circle cx="8" cy="15" r="2" /><path d="M14 14h4M14 17h4" /></Base>
);
export const IconeEtoile = (p: P) => (
  <Base {...p}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" /></Base>
);
export const IconeCarte = (p: P) => (
  <Base {...p}><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z" /><path d="M9 3v15M15 6v15" /></Base>
);
export const IconeCampagne = (p: P) => (
  <Base {...p}><path d="M4 21V4" /><path d="M4 4h11l-2 3.5L15 11H4" /><path d="M14 21l3-6 3 6M15 19h4" /></Base>
);
export const IconeSurvie = (p: P) => (
  <Base {...p}><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" /><path d="M8 11c1.5-1.5 2.5 1.5 4 0s2.5 1.5 4 0M8 15c1.5-1.5 2.5 1.5 4 0s2.5 1.5 4 0" /></Base>
);
export const IconeEscouade = (p: P) => (
  <Base {...p}><path d="M4 14a8 8 0 0 1 16 0z" /><path d="M2 14h20M7 18h10" /><path d="M12 6V4" /></Base>
);
export const IconeArmurerie = (p: P) => (
  <Base {...p}><path d="M2 10h14l2-2h4v4h-6l-2 3H9l-1 5H5l1-5H2z" /></Base>
);
export const IconeProfil = (p: P) => (
  <Base {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /><path d="M9 3.5l3-1.5 3 1.5" /></Base>
);
export const IconeReglages = (p: P) => (
  <Base {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></Base>
);
export const IconeCredits = (p: P) => (
  <Base {...p}><path d="M6 3h9l3 3v15H6z" /><path d="M9 9h6M9 13h6M9 17h4" /></Base>
);
export const IconeMedaille = (p: P) => (
  <Base {...p}><path d="M8 2l4 6 4-6" /><circle cx="12" cy="15" r="6" /><path d="M12 12l1 2h2l-1.6 1.3.6 2-2-1.2-2 1.2.6-2L9 14h2z" fill="currentColor" /></Base>
);
export const IconeTelecharger = (p: P) => (
  <Base {...p}><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></Base>
);
export const IconeEnvoyer = (p: P) => (
  <Base {...p}><path d="M12 21V9M7 14l5-5 5 5M4 3h16" /></Base>
);
export const IconeSortie = (p: P) => (
  <Base {...p}><path d="M15 4h4v16h-4M10 17l-5-5 5-5M5 12h11" /></Base>
);
export const IconeVille = (p: P) => (
  <Base {...p}><path d="M3 21h18M5 21V10l4-3v14M9 21V4h6v17M15 21v-9h4v9" /></Base>
);
export const IconeBriefing = (p: P) => (
  <Base {...p}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></Base>
);

export const LIBELLES_ETAT: Record<EtatVille, string> = {
  verrouillee: 'Verrouillée',
  a_liberer: 'À libérer',
  stabilisation: 'Stabilisation',
  liberee: 'Libérée',
};

export function IconeEtat({ etat, ...p }: P & { etat: EtatVille }) {
  if (etat === 'verrouillee') return <IconeCadenas {...p} />;
  if (etat === 'a_liberer') return <IconeCible {...p} />;
  if (etat === 'stabilisation') return <IconeBouclier {...p} />;
  return <IconeDrapeau {...p} />;
}

/** Pastille d'état : couleur + icône + texte (jamais la couleur seule). */
export function PastilleEtat({ etat, contreAttaque }: { etat: EtatVille; contreAttaque?: boolean }) {
  if (contreAttaque) {
    return (
      <span className="etat contre">
        <IconeAlerte /> Contre-attaque
      </span>
    );
  }
  return (
    <span className={`etat ${etat}`}>
      <IconeEtat etat={etat} /> {LIBELLES_ETAT[etat]}
    </span>
  );
}

export function Etoiles({ n, max = 3 }: { n: number; max?: number }) {
  return (
    <span className="etoiles" aria-label={`${n} étoile${n > 1 ? 's' : ''} sur ${max}`}>
      {'★'.repeat(n)}
      <span style={{ opacity: 0.3 }}>{'★'.repeat(Math.max(0, max - n))}</span>
    </span>
  );
}
