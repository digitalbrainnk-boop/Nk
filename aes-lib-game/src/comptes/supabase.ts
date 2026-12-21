// Service SÉPARÉ, prêt pour Supabase (tables profiles, campaign_state,
// soldier_avatars — voir supabase/schema.sql). Il est désactivé tant que
// VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY ne sont pas définis :
// le jeu marche alors à 100 % hors connexion, sans rien envoyer.
// Les photos des soldats ne sont JAMAIS envoyées : seule l'information
// « photo personnalisée oui/non » est synchronisée.
import { gradePourXp } from './grades';
import { validerSauvegarde, type Sauvegarde } from './sauvegarde';
import { lireJSON, ecrireJSON, supprimerCle } from './stockage';

const URL_SUPABASE = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '');
const CLE_ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const synchroConfiguree = Boolean(URL_SUPABASE && CLE_ANON && /^https:\/\//.test(URL_SUPABASE));

interface SessionDistante {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user_id: string;
}

const cleSession = (compteId: string) => `aes-lib.supabase.${compteId}`;

async function appel<T>(chemin: string, init: RequestInit & { jeton?: string } = {}): Promise<T> {
  if (!synchroConfiguree) throw new Error('Synchronisation en ligne non configurée.');
  const rep = await fetch(URL_SUPABASE + chemin, {
    ...init,
    headers: {
      apikey: CLE_ANON!,
      'Content-Type': 'application/json',
      ...(init.jeton ? { Authorization: `Bearer ${init.jeton}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!rep.ok) throw new Error(`Supabase a répondu ${rep.status}`);
  const t = await rep.text();
  return (t ? JSON.parse(t) : null) as T;
}

interface ReponseAuth {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: { id: string };
}

function versSession(r: ReponseAuth): SessionDistante {
  return { access_token: r.access_token, refresh_token: r.refresh_token, expires_at: Date.now() + r.expires_in * 1000, user_id: r.user.id };
}

/** Session anonyme Supabase liée au compte local (aucune adresse e-mail demandée). */
async function session(compteId: string): Promise<SessionDistante> {
  const s = lireJSON<SessionDistante>(cleSession(compteId));
  if (s && s.expires_at > Date.now() + 60_000) return s;
  let nouvelle: SessionDistante;
  if (s?.refresh_token) {
    nouvelle = versSession(
      await appel<ReponseAuth>('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh_token }) }),
    );
  } else {
    nouvelle = versSession(await appel<ReponseAuth>('/auth/v1/signup', { method: 'POST', body: JSON.stringify({}) }));
  }
  ecrireJSON(cleSession(compteId), nouvelle);
  return nouvelle;
}

export async function envoyerSauvegarde(compteId: string, pseudo: string, s: Sauvegarde, soldatsAvecPhoto: string[]): Promise<void> {
  const ses = await session(compteId);
  const fusion = { Prefer: 'resolution=merge-duplicates,return=minimal' };
  const maintenant = new Date().toISOString();
  await appel('/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    jeton: ses.access_token,
    headers: fusion,
    body: JSON.stringify({ id: ses.user_id, pseudo, xp: s.xp, grade: gradePourXp(s.xp).nom, updated_at: maintenant }),
  });
  await appel('/rest/v1/campaign_state?on_conflict=user_id', {
    method: 'POST',
    jeton: ses.access_token,
    headers: fusion,
    body: JSON.stringify({ user_id: ses.user_id, data: s, updated_at: maintenant }),
  });
  await appel('/rest/v1/soldier_avatars?on_conflict=user_id,soldier_id', {
    method: 'POST',
    jeton: ses.access_token,
    headers: fusion,
    body: JSON.stringify(
      ['zongo', 'sawadogo', 'ouedraogo', 'diallo', 'maiga', 'zara'].map((id) => ({
        user_id: ses.user_id,
        soldier_id: id,
        has_custom_photo: soldatsAvecPhoto.includes(id),
        updated_at: maintenant,
      })),
    ),
  });
}

export async function recupererSauvegarde(compteId: string): Promise<Sauvegarde | null> {
  const ses = await session(compteId);
  const lignes = await appel<{ data: unknown }[]>(`/rest/v1/campaign_state?user_id=eq.${encodeURIComponent(ses.user_id)}&select=data`, {
    jeton: ses.access_token,
  });
  return lignes?.[0] ? validerSauvegarde(lignes[0].data) : null;
}

export function oublierSession(compteId: string): void {
  supprimerCle(cleSession(compteId));
}
