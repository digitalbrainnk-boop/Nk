'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { env } from '@/lib/env'
import { flags } from '@/lib/flags'
import { LOCALES } from '@/lib/i18n'
import { CURRENCIES } from '@/lib/money'
import { allow, allowByIp } from '@/lib/rate-limit'
import { emailInput, otpCode, phone } from '@/lib/schemas'
import { safeNext } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'
import type { Result } from '@/lib/types'

/** Étape 1 : envoi du code. Même réponse que le compte existe ou non (pas d'énumération). */
export async function sendCode(input: { email?: string; phone?: string; name?: string; next?: string }): Promise<Result<{ to: string }>> {
  const byPhone = input.phone !== undefined
  if (byPhone && !flags.phoneLogin) return { ok: false, error: 'NOT_ALLOWED' }
  const target = byPhone ? phone.safeParse(input.phone) : emailInput.shape.email.safeParse(input.email)
  const name = emailInput.shape.name.safeParse(input.name)
  if (!target.success || !name.success) return { ok: false, error: 'INVALID' }
  if (!(await allowByIp('login', 10, 900)) || !(await allow('login:to', target.data, 4, 900))) return { ok: false, error: 'RATE_LIMITED' }

  const data = name.data ? { display_name: name.data } : undefined
  const auth = (await getDb()).auth
  const { error } = byPhone
    ? await auth.signInWithOtp({ phone: target.data, options: { data } })
    : await auth.signInWithOtp({ email: target.data, options: { data, emailRedirectTo: `${env.siteUrl}/auth/callback?next=${encodeURIComponent(safeNext(input.next))}` } })
  if (error) {
    console.error('sendCode', error.code, error.message)
    return { ok: false, error: error.status === 429 ? 'RATE_LIMITED' : 'GENERIC' }
  }
  return { ok: true, to: target.data }
}

/** Étape 2 : 6 essais par quart d'heure et par destinataire, pour rendre la force brute inutile. */
export async function verifyCode(input: { to: string; code: string }): Promise<Result> {
  const code = otpCode.safeParse(input.code)
  const to = z.string().max(254).safeParse(input.to)
  if (!code.success || !to.success) return { ok: false, error: 'BAD_CODE' }
  if (!(await allowByIp('verify', 20, 900)) || !(await allow('verify:to', to.data, 6, 900))) return { ok: false, error: 'RATE_LIMITED' }
  const { error } = await (await getDb()).auth.verifyOtp(
    to.data.includes('@') ? { email: to.data, token: code.data, type: 'email' } : { phone: to.data, token: code.data, type: 'sms' })
  return error ? { ok: false, error: 'BAD_CODE' } : { ok: true }
}

export async function signOut() {
  await (await getDb()).auth.signOut()
  redirect('/')
}

export async function setPreference(key: 'locale' | 'currency', value: string) {
  const parsed = key === 'locale' ? z.enum(LOCALES).safeParse(value) : z.enum(CURRENCIES).safeParse(value)
  if (parsed.success) (await cookies()).set(key === 'locale' ? 'locale' : 'currency', parsed.data, { maxAge: 31536000, sameSite: 'lax', path: '/', httpOnly: true })
}
