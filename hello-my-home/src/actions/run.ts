import 'server-only'
import type { z } from 'zod'
import { getAccount, type Account } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'
import type { Result } from '@/lib/types'

type Db = Awaited<ReturnType<typeof getDb>>
/** Erreur dont le code est montrable à l'utilisateur (traduit par err.<CODE>). */
export class Fail extends Error {}

/**
 * Passage obligé de toute action authentifiée : entrée validée par Zod, compte actif,
 * client soumis à la RLS, et aucune erreur technique renvoyée au navigateur.
 * (CSRF : Next.js refuse toute Server Action dont l'Origin diffère du Host ; cookies SameSite=Lax.)
 */
export async function run<S extends z.ZodType, R extends object>(
  schema: S, input: unknown, fn: (data: z.output<S>, db: Db, account: Account) => Promise<R | void>,
): Promise<Result<R>> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'INVALID' }
  const account = await getAccount()
  if (!account) return { ok: false, error: 'LOGIN' }
  if (account.is_suspended) return { ok: false, error: 'NOT_ALLOWED' }
  try {
    return { ok: true, ...((await fn(parsed.data, await getDb(), account)) ?? ({} as R)) }
  } catch (e) {
    if (e instanceof Fail) return { ok: false, error: e.message }
    console.error('action', e)
    return { ok: false, error: 'GENERIC' }
  }
}

type DbError = { code?: string; message: string } | null
/** Traduit une erreur Postgres : P0001 = règle métier (code parlant), le reste est masqué. */
export function check(error: DbError) {
  if (!error) return
  if (error.code === 'P0001' && /^[A-Z_]+$/.test(error.message)) throw new Fail(error.message)
  if (error.code === '23505') throw new Fail('DUPLICATE')
  if (error.code === '42501') throw new Fail('NOT_ALLOWED')
  if (error.code === '23514' || error.code === '22P02') throw new Fail('INVALID')
  throw new Error(`${error.code}: ${error.message}`)
}
