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

// La carte (d3, données géographiques) n'est chargée qu'à la demande.
const EcranCarte = lazy(() => import('./carte/EcranCarte'));
const EcranPlanVille = lazy(() => import('./carte/EcranPlanVille'));
// Le moteur 3D (Three.js) aussi : il n'est téléchargé qu'au premier combat.
const EcranCombat = lazy(() => import('./combat/EcranCombat'));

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
    default:
      return <EcranMenu />;
  }
}

/** Lance la musique des menus après le premier geste (règle des navigateurs). */
function Musique() {
  const { sauvegarde } = useJoueur();
  const combat = ROUTES_COMBAT.includes(useRoute().nom);
  const volume = combat || sauvegarde.reglages.muet ? 0 : sauvegarde.reglages.volumeMusique;
  const [geste, setGeste] = useState(false);
  useEffect(() => {
    if (geste) return;
    const ok = () => setGeste(true);
    window.addEventListener('pointerdown', ok, { once: true });
    return () => window.removeEventListener('pointerdown', ok);
  }, [geste]);
  useEffect(() => {
    if (!geste) return;
    if (volume > 0) demarrerMusique();
    else arreterMusique();
  }, [geste, volume]);
  useEffect(() => {
    const pause = () => (document.visibilityState === 'hidden' ? arreterMusique() : geste && volume > 0 && demarrerMusique());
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
