// Installe le service worker (mode hors connexion) et propose les nouvelles
// versions sans jamais bloquer celle qui est déjà en cache.
import { useEffect, useState } from 'react';

// Vrai seulement quand le joueur a demandé la mise à jour : la toute première
// installation du mode hors connexion ne doit pas recharger la page (cela
// effacerait par exemple le pseudo en cours de saisie).
let miseAJourDemandee = false;

export function MiseAJour() {
  const [enAttente, setEnAttente] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    // Dans l'APK, les fichiers sont déjà dans l'application : pas de service worker.
    const natif = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
    if (!import.meta.env.PROD || natif || !('serviceWorker' in navigator)) return;
    let rechargement = false;
    const surChangement = () => {
      if (rechargement || !miseAJourDemandee) return;
      rechargement = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', surChangement);

    let enregistrement: ServiceWorkerRegistration | undefined;
    const verifier = () => void enregistrement?.update().catch(() => undefined);
    const surVisible = () => document.visibilityState === 'visible' && verifier();

    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        enregistrement = reg;
        if (reg.waiting && navigator.serviceWorker.controller) setEnAttente(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const nouveau = reg.installing;
          nouveau?.addEventListener('statechange', () => {
            if (nouveau.state === 'installed' && navigator.serviceWorker.controller) setEnAttente(nouveau);
          });
        });
      })
      .catch(() => undefined);
    document.addEventListener('visibilitychange', surVisible);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', surChangement);
      document.removeEventListener('visibilitychange', surVisible);
    };
  }, []);

  if (!enAttente) return null;
  return (
    <div className="bandeau-maj" role="status">
      <span className="espace petit">Nouvelle version du jeu prête (ta progression est conservée).</span>
      <button className="bouton discret" onClick={() => setEnAttente(null)}>
        Plus tard
      </button>
      <button
        className="bouton vert"
        onClick={() => {
          miseAJourDemandee = true;
          enAttente.postMessage('AES_ACTIVER');
        }}
      >
        Mettre à jour
      </button>
    </div>
  );
}
