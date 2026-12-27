import 'server-only'
import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { getAdminDb } from './supabase/admin'

/**
 * Limite par adresse IP, pour les actions faites AVANT connexion.
 * Les limites par utilisateur (messages, annonces, signalements, numéros) sont dans la base :
 * elles s'appliquent même à qui appelle l'API Supabase sans passer par le site.
 */
export async function allowByIp(action: string, max: number, seconds: number) {
  const h = await headers()
  // Sur Vercel, ces en-têtes sont réécrits par la plateforme : le client ne peut pas les falsifier.
  const ip = h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
  return allow(`${action}:ip`, ip, max, seconds)
}

/** Les identifiants (IP, email, téléphone) sont hachés : la table ne contient aucune donnée personnelle lisible. */
export async function allow(action: string, id: string, max: number, seconds: number) {
  const hashed = createHash('sha256').update(id + (process.env.SUPABASE_SECRET_KEY ?? '')).digest('hex').slice(0, 32)
  const { data, error } = await getAdminDb().rpc('check_rate_limit', { p_bucket: `${action}:${hashed}`, p_max: max, p_seconds: seconds })
  if (error) console.error('rate limit', error.message)
  return data === true // en cas de panne on refuse
}
