/* AES LIB GAME — service worker (mode hors connexion).
 *
 * - Chaque version du jeu a son propre cache (« aes-lib-<version> »).
 * - Une nouvelle version se télécharge en arrière-plan pendant que
 *   l'ancienne continue de marcher depuis son cache : rien n'est bloqué.
 * - Le jeu affiche « Nouvelle version prête » ; le joueur choisit quand
 *   l'appliquer. Sinon elle s'active d'elle-même au prochain lancement.
 * - La page d'accueil est demandée au réseau d'abord (3 s maximum),
 *   puis au cache : hors connexion, le jeu démarre quand même.
 *
 * La version et la liste des fichiers sont écrites automatiquement par
 * « npm run build » (voir vite.config.ts).
 */
const VERSION = '__AES_VERSION__';
const FICHIERS = /*__AES_PRECACHE__*/ [];
const PREFIXE = 'aes-lib-';
const CACHE = PREFIXE + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Petits lots pour ne pas saturer les téléphones modestes.
      for (let i = 0; i < FICHIERS.length; i += 8) {
        await cache.addAll(FICHIERS.slice(i, i + 8).map((u) => new Request(u, { cache: 'reload' })));
      }
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'AES_ACTIVER') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cles = await caches.keys();
      await Promise.all(cles.filter((c) => c.startsWith(PREFIXE) && c !== CACHE).map((c) => caches.delete(c)));
      await self.clients.claim();
    })(),
  );
});

async function depuisCache(requete) {
  const cache = await caches.open(CACHE);
  return (await cache.match(requete, { ignoreSearch: true })) || (await caches.match(requete, { ignoreSearch: true }));
}

async function pageAccueil(requete) {
  const reseau = fetch(requete).then((r) => (r && r.ok ? r : Promise.reject(new Error('réponse invalide'))));
  const delai = new Promise((_, ko) => setTimeout(() => ko(new Error('délai')), 3000));
  try {
    return await Promise.race([reseau, delai]);
  } catch {
    const cache = await caches.open(CACHE);
    return (await cache.match('./index.html')) || (await cache.match('./')) || (await reseau.catch(() => Response.error()));
  }
}

self.addEventListener('fetch', (event) => {
  const requete = event.request;
  if (requete.method !== 'GET') return;
  const url = new URL(requete.url);
  if (url.origin !== self.location.origin) return;

  if (requete.mode === 'navigate') {
    event.respondWith(pageAccueil(requete));
    return;
  }
  event.respondWith(
    (async () => {
      const trouve = await depuisCache(requete);
      if (trouve) return trouve;
      const reponse = await fetch(requete);
      if (reponse.ok && reponse.type === 'basic') {
        const cache = await caches.open(CACHE);
        cache.put(requete, reponse.clone());
      }
      return reponse;
    })(),
  );
});
