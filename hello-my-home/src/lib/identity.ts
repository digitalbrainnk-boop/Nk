import 'server-only'
import type { Identity } from '@/components/identity-form'
import { getDb } from './supabase/server'

export async function getIdentity(id: string): Promise<Identity & { phone_verified: boolean; trust_level: number }> {
  const db = await getDb()
  const [{ data: p }, { data: s }] = await Promise.all([
    db.from('profiles').select('display_name, avatar_path, advertiser_type, bio, kyc_verified, phone_verified, trust_level').eq('id', id).single(),
    db.from('profile_private').select('contact_phone, whatsapp_phone').eq('user_id', id).maybeSingle(),
  ])
  if (!p) throw new Error('Profil introuvable')
  return { ...p, contact_phone: s?.contact_phone ?? null, whatsapp_phone: s?.whatsapp_phone ?? null }
}
