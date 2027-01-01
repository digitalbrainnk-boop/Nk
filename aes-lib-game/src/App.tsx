import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { compteActif, deconnecter, type Compte } from './comptes/comptes';
import { chargerSauvegarde } from './comptes/sauvegarde';
import { EcranConnexion } from './comptes/EcranConnexion';
import { EcranProfil } from './comptes/EcranProfil';
import { EcranCampagne } from './campagne/EcranCampagne';
import { EcranBriefing } from './campagne/EcranBriefing';
import { EcranEscouade } from './escouade/EcranEscouade';
import { EcranSoldat } from './escouade/EcranSoldat';
import { EcranMenu } from './interface/EcranMenu';
import { EcranJouer } from './interface/EcranJouer';
import { EcranClassement } from './interface/EcranClassement';
import { EcranAide } from './interface/EcranAide';
import { EcranBoutique } from './interface/EcranBoutique';
import { EcranRepos } from './base/EcranRepos';
import { EcranBurkina } from './interface/EcranBurkina';
import { EcranArmurerie } from './interface/EcranArmurerie';
import { EcranReglages } from './interface/EcranReglages';
import { EcranCredits } from './interface/EcranCredits';
import { EcranSurvie } from './interface/EcranSurvie';
import { EcranOperationRapide } from './combat/EcranOperationRapide';
import { lireModeCampagne, lireModeRapide, type ModeCombat } from './combat/modes';
import { FournisseurJoueur, useJoueur } from './interface/joueur';
import { MiseAJour } from './interface/MiseAJour';
import { naviguer, useRoute } from './interface/navigation';
import { arreterMusique, demarrerMusique } from './sons/musique';
import { introAuto } from './intro/scenario';

// La carte (d3, données géographiques) n'est chargée qu'à la demande.
const EcranCarte = lazy(() => import('./carte/EcranCarte'));
const EcranPlanVille = lazy(() => import('./carte/EcranPlanVille'));
// Le moteur 3D (Three.js) aussi : il n'est téléchargé qu'au premier combat.
const EcranCombat = lazy(() => import('./combat/EcranCombat'));
// L'intro (viseur, titre, voix off) : un petit morceau à part.
const EcranIntro = lazy(() => import('./intro/EcranIntro'));

/** L'intro se lance au démarrage, sauf si le joueur l'a désactivée (ou pour les tests : ?sansintro). */
function introAuDemarrage(): boolean {
  if (typeof window === 'undefined') return false;
  const q = window.location.search;
  if (q.includes('sansintro') || q.includes('debug')) return false;
  return introAuto();
}

/** Revoir l'intro depuis les réglages. */
function RevoirIntro() {
  const { sauvegarde } = useJoueur();
  return (
    <Suspense fallback={<div className="chargement">Chargement…</div>}>
      <EcranIntro onFin={() => naviguer('menu', undefined, true)} reglages={sauvegarde.reglages} garderMusique />
    </Suspense>
  );
}

/** Écrans de combat : pas de musique de menu. */
export const ROUTES_COMBAT = ['mission', 'rapide-jeu', 'entrainement'];

function Combat({ genre, param }: { genre: 'campagne' | 'rapide' | 'entrainement'; param?: string }) {
  const mode = useMemo<ModeCombat | null>(() => (genre === 'entrainement' ? { genre } : genre === 'rapide' ? lireModeRapide(param) : lireModeCampagne(param)), [genre, param]);
  if (!mode) {
    return (
      <div className="chargement">
        <p>Mission introuvable.</p>
        <button className="bouton principal" onClick={() => naviguer('menu', undefined, true)}>
          Menu
        </button>
      </div>
    );
  }
  return (
    <Suspense fallback={<div className="chargement">Chargement du moteur 3D…</div>}>
      <EcranCombat mode={mode} />
    </Suspense>
  );
}

function Routeur() {
  const route = useRoute();
  switch (route.nom) {
    case 'campagne':
      return <EcranCampagne paysInitial={route.param} />;
    case 'briefing':
      return <EcranBriefing villeId={route.param ?? ''} />;
    case 'carte':
      return (
        <Suspense fallback={<div className="chargement">Chargement de la carte…</div>}>
          <EcranCarte villeFocus={route.param} />
        </Suspense>
      );
    case 'ville':
      return (
        <Suspense fallback={<div className="chargement">Chargement du plan…</div>}>
          <EcranPlanVille villeId={route.param ?? ''} />
        </Suspense>
      );
    case 'jouer':
      return <EcranJouer />;
    case 'classement':
      return <EcranClassement />;
    case 'aide':
      return <EcranAide />;
    case 'boutique':
      return <EcranBoutique />;
    case 'repos':
      return <EcranRepos />;
    case 'burkina':
      return <EcranBurkina />;
    case 'escouade':
      return <EcranEscouade />;
    case 'soldat':
      return <EcranSoldat soldatId={route.param ?? ''} />;
    case 'armurerie':
      return <EcranArmurerie />;
    case 'profil':
      return <EcranProfil />;
    case 'reglages':
      return <EcranReglages />;
    case 'credits':
      return <EcranCredits />;
    case 'survie':
      return <EcranSurvie />;
    case 'rapide':
      return <EcranOperationRapide />;
    case 'mission':
      return <Combat key={route.param} genre="campagne" param={route.param} />;
    case 'rapide-jeu':
      return <Combat key={route.param} genre="rapide" param={route.param} />;
    case 'entrainement':
      return <Combat key="entrainement" genre="entrainement" />;
    case 'intro':
      return <RevoirIntro />;
    default:
      return <EcranMenu />;
  }
}

/** Musique des menus : tout de suite si le téléphone le permet, sinon au premier toucher. */
function Musique() {
  const { sauvegarde } = useJoueur();
  const route = useRoute().nom;
  const combat = ROUTES_COMBAT.includes(route);
  const volume = combat || sauvegarde.reglages.muet ? 0 : sauvegarde.reglages.volumeMusique;
  const [geste, setGeste] = useState(true);
  useEffect(() => {
    if (geste) return;
    const ok = () => setGeste(true);
    window.addEventListener('pointerdown', ok, { once: true });
    return () => window.removeEventListener('pointerdown', ok);
  }, [geste]);
  useEffect(() => {
    if (!geste || route === 'intro') return;
    if (volume > 0) {
      void demarrerMusique().then((ok) => {
        if (!ok) setGeste(false);
      });
    } else arreterMusique();
  }, [geste, volume, route]);
  useEffect(() => {
    const pause = () => (document.visibilityState === 'hidden' ? arreterMusique() : geste && volume > 0 && void demarrerMusique());
    document.addEventListener('visibilitychange', pause);
    return () => {
      document.removeEventListener('visibilitychange', pause);
      arreterMusique();
    };
  }, [geste, volume]);
  return null;
}

export function App() {
  const [compte, setCompte] = useState<Compte | null>(() => compteActif());
  const [intro, setIntro] = useState(introAuDemarrage);
  const [toast, setToast] = useState<string | null>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const notifier = useCallback((m: string) => {
    setToast(m);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const deconnexion = useCallback(() => {
    arreterMusique();
    deconnecter();
    setCompte(null);
    naviguer('menu', undefined, true);
  }, []);

  const sauvegarde = useMemo(() => (compte ? chargerSauvegarde(compte.id) : null), [compte]);

  if (intro) {
    return (
      <Suspense fallback={<div className="chargement">AES LIB GAME</div>}>
        <EcranIntro onFin={() => setIntro(false)} reglages={sauvegarde?.reglages ?? null} garderMusique={!!sauvegarde && !sauvegarde.reglages.muet} />
      </Suspense>
    );
  }

  return (
    <>
      {compte && sauvegarde ? (
        <FournisseurJoueur key={compte.id} compte={compte} sauvegardeInitiale={sauvegarde} onDeconnexion={deconnexion} notifier={notifier}>
          <Musique />
          <Routeur />
        </FournisseurJoueur>
      ) : (
        <EcranConnexion
          onConnecte={(c) => {
            setCompte(c);
            naviguer('menu', undefined, true);
          }}
          notifier={notifier}
        />
      )}
      <MiseAJour />
      {toast ? (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </>
  );
}
