// Navigation par adresse (#ecran--parametre) : le bouton « retour »
// d'Android ramène à l'écran précédent au lieu de quitter le jeu.
import { useEffect, useState } from 'react';

export interface Route {
  nom: string;
  param?: string;
}

// Format : #ecran ou #ecran--parametre (lettres, chiffres et tirets seulement :
// ce format simple passe partout, y compris dans les aperçus intégrés).
// L'ancien format #/ecran/parametre est encore compris.
export function lireRoute(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  const i = h.indexOf('--');
  const [nom, param] = h.includes('/') ? h.split('/') : i >= 0 ? [h.slice(0, i), h.slice(i + 2)] : [h];
  return { nom: nom || 'menu', param: param ? decodeURIComponent(param) : undefined };
}

function signaler() {
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function naviguer(nom: string, param?: string, remplacer = false) {
  const url = '#' + nom + (param ? '--' + encodeURIComponent(param) : '');
  if (remplacer) window.history.replaceState({ aes: true }, '', url);
  else window.history.pushState({ aes: true }, '', url);
  signaler();
}

/** Revient à l'écran précédent, ou à l'écran parent si on est arrivé directement. */
export function retour(parent = 'menu') {
  if (window.history.state?.aes) window.history.back();
  else naviguer(parent, undefined, true);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(lireRoute);
  useEffect(() => {
    const maj = () => setRoute(lireRoute());
    window.addEventListener('hashchange', maj);
    window.addEventListener('popstate', maj);
    return () => {
      window.removeEventListener('hashchange', maj);
      window.removeEventListener('popstate', maj);
    };
  }, []);
  return route;
}
