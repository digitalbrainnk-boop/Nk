// httpOnly : aucun script du navigateur, même injecté, ne peut lire la session.
// Conséquence voulue : toutes les opérations authentifiées passent par le serveur.
export const SESSION_COOKIE = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: (process.env.NEXT_PUBLIC_SITE_URL ?? '').startsWith('https://'),
  path: '/',
}
