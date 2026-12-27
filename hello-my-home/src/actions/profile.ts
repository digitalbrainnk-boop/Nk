'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { flags } from '@/lib/flags'
import { allow } from '@/lib/rate-limit'
import { identityInput, otpCode, phone } from '@/lib/schemas'
import { check, Fail, run } from './run'

export async function saveIdentity(input: z.input<typeof identityInput>) {
  return run(identityInput, input, async ({ contact_phone, whatsapp_phone, ...pub }, db, me) => {
    check((await db.from('profiles').update(pub).eq('id', me.id)).error)
    check((await db.from('profile_private').update({ contact_phone, whatsapp_phone }).eq('user_id', me.id)).error)
    revalidatePath('/profile')
  })
}
export async function sendPhoneCode(number: string) {
  return run(phone, number, async (to, db, me) => {
    if (!flags.phoneLogin) throw new Fail('NOT_ALLOWED')
    if (!(await allow('phone', me.id, 4, 3600))) throw new Fail('RATE_LIMITED')
    const { error } = await db.auth.updateUser({ phone: to })
    if (error) throw new Fail(error.status === 429 ? 'RATE_LIMITED' : 'GENERIC')
  })
}
export async function verifyPhoneCode(number: string, code: string) {
  return run(z.object({ number: phone, code: otpCode }), { number, code }, async (d, db, me) => {
    if (!(await allow('phone-verify', me.id, 6, 900))) throw new Fail('RATE_LIMITED')
    const { error } = await db.auth.verifyOtp({ phone: d.number, token: d.code, type: 'phone_change' })
    if (error) throw new Fail('BAD_CODE')
    revalidatePath('/profile')
  })
}
