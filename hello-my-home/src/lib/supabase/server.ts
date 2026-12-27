import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { cache } from 'react'
import type { Database } from '../database.types'
import { env } from '../env'
import { SESSION_COOKIE } from './cookies'

/** Client agissant au nom de l'utilisateur connecté : la RLS s'applique. À utiliser par défaut. */
export const getDb = cache(async () => {
  const store = await cookies()
  return createServerClient<Database>(env.supabaseUrl, env.supabaseKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const c of list) store.set(c.name, c.value, c.options)
        } catch {
          // Rendu d'une page : l'écriture y est interdite, src/proxy.ts s'en charge.
        }
      },
    },
  })
})
