import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IconeRetour } from './Icones';
import { retour } from './navigation';
import { sonClic } from '../sons/audio';

export function Ecran({ titre, parent = 'menu', actions, children }: { titre: string; parent?: string; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    window.scrollTo(0, 0);
    document.getElementById('racine')?.scrollTo?.(0, 0);
  }, [titre]);
  return (
    <div className="ecran">
      <header className="entete">
        <button
          className="bouton icone"
          aria-label="Retour"
          onClick={() => {
            sonClic();
            retour(parent);
          }}
        >
          <IconeRetour width={22} height={22} />
        </button>
        <h1>{titre}</h1>
        {actions}
      </header>
      <main className="contenu">{children}</main>
    </div>
  );
}

export function Section({ titre, children, className = '' }: { titre?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`carte-ui ${className}`}>
      {titre ? <div className="titre-section">{titre}</div> : null}
      {children}
    </section>
  );
}

export function Modale({ titre, onFermer, children }: { titre: string; onFermer: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', echap);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', echap);
  }, [onFermer]);
  return (
    <div className="voile" onClick={(e) => e.target === e.currentTarget && onFermer()}>
      <div className="modale" role="dialog" aria-modal="true" aria-label={titre} tabIndex={-1} ref={ref}>
        <h2>{titre}</h2>
        {children}
      </div>
    </div>
  );
}

/** Demande une confirmation ; si « mot » est donné, il faut le taper pour valider. */
export function Confirmation({
  titre,
  message,
  libelle,
  danger,
  mot,
  onValider,
  onFermer,
}: {
  titre: string;
  message: ReactNode;
  libelle: string;
  danger?: boolean;
  mot?: string;
  onValider: () => void | Promise<void>;
  onFermer: () => void;
}) {
  const [saisie, setSaisie] = useState('');
  const [enCours, setEnCours] = useState(false);
  const ok = !mot || saisie.trim().toUpperCase() === mot;
  return (
    <Modale titre={titre} onFermer={onFermer}>
      <div>{message}</div>
      {mot ? (
        <div>
          <label className="etiquette" htmlFor="confirmation-mot">
            Tape « {mot} » pour confirmer
          </label>
          <input id="confirmation-mot" className="champ" value={saisie} onChange={(e) => setSaisie(e.target.value)} autoComplete="off" />
        </div>
      ) : null}
      <div className="ligne">
        <button className="bouton espace" onClick={onFermer}>
          Annuler
        </button>
        <button
          className={`bouton espace ${danger ? 'danger' : 'principal'}`}
          disabled={!ok || enCours}
          onClick={async () => {
            setEnCours(true);
            try {
              await onValider();
            } finally {
              setEnCours(false);
            }
          }}
        >
          {libelle}
        </button>
      </div>
    </Modale>
  );
}

export function Barre({ valeur, verte, label }: { valeur: number; verte?: boolean; label: string }) {
  const v = Math.max(0, Math.min(1, valeur));
  return (
    <div className={`barre ${verte ? 'verte' : ''}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}>
      <span style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function Anneau({ pourcentage, label }: { pourcentage: number; label: string }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <div className="anneau" role="img" aria-label={`${label} : ${pourcentage} %`}>
      <svg viewBox="0 0 92 92">
        <circle cx="46" cy="46" r={r} fill="none" stroke="#151b20" strokeWidth="9" />
        <circle cx="46" cy="46" r={r} fill="none" stroke="url(#degrade-anneau)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(pourcentage / 100) * c} ${c}`} />
        <defs>
          <linearGradient id="degrade-anneau">
            <stop offset="0" stopColor="#b5532a" />
            <stop offset="1" stopColor="#4caf6a" />
          </linearGradient>
        </defs>
      </svg>
      <div className="pourcent">{pourcentage}%</div>
    </div>
  );
}

export function Insigne({ niveau }: { niveau: number }) {
  return (
    <span className="insigne" aria-hidden="true">
      {Array.from({ length: niveau }, (_, i) => (
        <svg key={i} width="10" height="14" viewBox="0 0 10 14">
          <path d="M1 5l4-3 4 3v3L5 5 1 8z" fill="currentColor" />
          <path d="M1 11l4-3 4 3v2L5 10l-4 3z" fill="currentColor" opacity="0.7" />
        </svg>
      ))}
    </span>
  );
}

export function Embleme({ taille = 72 }: { taille?: number }) {
  return <img src="./assets/icones/embleme.svg" width={taille} height={taille} alt="Emblème AES LIB GAME" />;
}

export function telechargerTexte(nom: string, texte: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([texte], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function lireFichierTexte(f: File): Promise<string> {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => ko(r.error);
    r.readAsText(f);
  });
}

/** Écran plein cadre sur l'image d'accueil assombrie (Jouer, Boutique, Classement…). */
export function EcranCod({ titre, parent = 'menu', droite, children }: { titre: string; parent?: string; droite?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.getElementById('racine')?.scrollTo?.(0, 0);
  }, [titre]);
  return (
    <div
      className="ecran-cod"
      style={{
        backgroundImage: 'linear-gradient(90deg, rgba(5,7,9,0.95) 0%, rgba(5,7,9,0.8) 60%, rgba(5,7,9,0.92) 100%), url(./assets/menu/accueil-petit.webp)',
      }}
    >
      <header className="cod-entete">
        <button
          className="bouton icone"
          aria-label="Retour"
          onClick={() => {
            sonClic();
            retour(parent);
          }}
        >
          <IconeRetour width={22} height={22} />
        </button>
        <h1>{titre}</h1>
        {droite}
      </header>
      <main className="cod-corps">{children}</main>
    </div>
  );
}
