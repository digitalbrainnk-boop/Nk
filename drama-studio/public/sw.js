// Service worker de DB Drama Studio.
// - Rend l'application installable sur Android.
// - Met en cache les fichiers statiques (versionnés par Next.js) et les icônes.
// - Affiche une page « hors ligne » si le réseau est coupé.
// Ne touche jamais aux appels API, à la connexion ni aux fichiers Supabase.

const VERSION = "dbds-v1";
const PAGE_HORS_LIGNE = "/hors-ligne";
const A_PRECHARGER = [PAGE_HORS_LIGNE, "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(A_PRECHARGER))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const requete = event.request;
  if (requete.method !== "GET") return;

  const url = new URL(requete.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  // Fichiers statiques immuables : cache d'abord.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(requete).then(
        (enCache) =>
          enCache ||
          fetch(requete).then((reponse) => {
            if (reponse.ok) {
              const copie = reponse.clone();
              caches.open(VERSION).then((cache) => cache.put(requete, copie));
            }
            return reponse;
          }),
      ),
    );
    return;
  }

  // Pages : toujours le réseau (données à jour), page hors ligne en secours.
  if (requete.mode === "navigate") {
    event.respondWith(
      fetch(requete).catch(() =>
        caches.match(PAGE_HORS_LIGNE).then((page) => page || Response.error()),
      ),
    );
  }
});
