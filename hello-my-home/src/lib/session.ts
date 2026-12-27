import 'server-only'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import { getDb } from './supabase/server'

export type Account = {
  id: string; role: 'user' | 'moderator' | 'admin'; is_suspended: boolean; display_name: string; avatar_path: string | null
  unread_notifications: number; unread_messages: number
}
export const getAccount = cache(async (): Promise<Account | null> => {
  const db = await getDb()
  const { data } = await db.auth.getClaims() // vérifie la signature du jeton
  if (!data?.claims) return null
  const { data: account } = await db.rpc('my_account')
  return (account as Account | null) ?? null
})
export async function requireAccount(next: string) {
  return (await getAccount()) ?? redirect(`/login?next=${encodeURIComponent(next)}`)
}
export const isStaff = (a: Account | null) => !!a && !a.is_suspended && a.role !== 'user'
/** 404 et non 403 : on ne confirme pas l'existence de la page à un curieux. */
export async function requireStaff() {
  const account = await getAccount()
  if (!account || !isStaff(account)) notFound()
  return account
}
/** N'accepte qu'un chemin interne : pas de redirection vers un site tiers après connexion. */
export const safeNext = (next: unknown) =>
  typeof next === 'string' && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : '/'
