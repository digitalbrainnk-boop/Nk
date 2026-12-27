import 'server-only'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../database.types'
import { env } from '../env'

/**
 * Client à pleins pouvoirs : IGNORE la RLS. Toujours vérifier les droits avec getDb() avant.
 * Usages : dépôt de fichiers nettoyés, URL signées, limites par adresse IP, taux de change.
 */
export function getAdminDb() {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw new Error("Variable d'environnement manquante : SUPABASE_SECRET_KEY")
  return createClient<Database>(env.supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
