// Paysage automatique : le jeu ne demande jamais de tourner le téléphone.
// - Application Android (APK) : l'écran est verrouillé en paysage par le
//   manifeste (sensorLandscape), il suit le capteur dans les deux sens.
// - Navigateur : au premier toucher, plein écran + verrouillage paysage quand
//   le navigateur le permet ; sinon, si la fenêtre reste en portrait, toute
//   l'interface est tournée d'un quart de tour (classe « force-paysage »).

const CLASSE = 'force-paysage';

export function rotationForcee(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains(CLASSE);
}

/** Largeur et hauteur de l'interface telles que le joueur les voit (toujours paysage). */
export function tailleEcran(): { l: number; h: number } {
  return rotationForcee() ? { l: window.innerHeight, h: window.innerWidth } : { l: window.innerWidth, h: window.innerHeight };
}

/** Coordonnées d'un pointeur dans le repère de l'interface (paysage). */
export function pointEcran(clientX: number, clientY: number): { x: number; y: number } {
  return rotationForcee() ? { x: clientY, y: window.innerWidth - clientX } : { x: clientX, y: clientY };
}

/** Déplacement d'un pointeur dans le repère de l'interface. */
export function deltaEcran(dx: number, dy: number): { x: number; y: number } {
  return rotationForcee() ? { x: dy, y: -dx } : { x: dx, y: dy };
}

/** Position d'un pointeur dans un élément (repère de l'élément), avec sa taille. */
export function pointDans(clientX: number, clientY: number, el: Element): { x: number; y: number; l: number; h: number } {
  const r = el.getBoundingClientRect();
  if (rotationForcee()) return { x: clientY - r.top, y: r.right - clientX, l: r.height, h: r.width };
  return { x: clientX - r.left, y: clientY - r.top, l: r.width, h: r.height };
}

function majClasse() {
  const portrait = window.innerHeight > window.innerWidth * 1.05;
  const racine = document.documentElement;
  racine.classList.toggle(CLASSE, portrait);
  racine.style.setProperty('--fenetre-l', `${window.innerWidth}px`);
  racine.style.setProperty('--fenetre-h', `${window.innerHeight}px`);
}

async function pleinEcranPaysage() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {
    /* refusé (aperçu intégré, iPhone…) : la rotation de l'interface prend le relais */
  }
  try {
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    /* non pris en charge */
  }
  majClasse();
}

let installe = false;

/** À appeler une fois au démarrage. */
export function installerPaysage() {
  if (installe || typeof window === 'undefined') return;
  installe = true;
  majClasse();
  window.addEventListener('resize', majClasse);
  window.addEventListener('orientationchange', () => setTimeout(majClasse, 120));
  const natif = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
  if (natif) return;
  // sur téléphone, le premier toucher passe en plein écran paysage
  const premier = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    window.removeEventListener('pointerup', premier);
    void pleinEcranPaysage();
  };
  window.addEventListener('pointerup', premier);
}

/** Relance le plein écran paysage (avant un combat). */
export function demanderPaysage() {
  void pleinEcranPaysage();
}
