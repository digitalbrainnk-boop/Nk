// Chemins accessibles sans être connecté, et protection contre les
// redirections vers un autre site après la connexion.

const PUBLICS = ["/connexion", "/auth/", "/hors-ligne", "/manifest.webmanifest", "/sw.js", "/icons/"];

export function cheminPublic(pathname: string): boolean {
  return PUBLICS.some((p) => (p.endsWith("/") ? pathname.startsWith(p) : pathname === p));
}

/**
 * Renvoie un chemin interne sûr pour la redirection après connexion.
 * Refuse les URL absolues, « //autre-site.com », les antislashs et tout
 * ce qui ne commence pas par un seul « / ».
 */
export function cheminSur(valeur: string | null | undefined, defaut = "/projets"): string {
  if (!valeur) return defaut;
  if (!valeur.startsWith("/")) return defaut;
  if (valeur.startsWith("//") || valeur.includes("\\")) return defaut;
  if (/[\u0000-\u001f]/.test(valeur)) return defaut;
  try {
    const url = new URL(valeur, "https://exemple.invalid");
    if (url.origin !== "https://exemple.invalid") return defaut;
    return url.pathname + url.search + url.hash;
  } catch {
    return defaut;
  }
}
