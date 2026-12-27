'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { uuid } from '@/lib/schemas'
import { isStaff } from '@/lib/session'
import { getAdminDb } from '@/lib/supabase/admin'
import { check, Fail, run } from './run'

const decision = z.object({
  kind: z.enum(['listing_ok', 'listing_no', 'onsite', 'video', 'kyc_ok', 'kyc_no', 'report_ok', 'report_no', 'phone', 'suspend']),
  id: uuid, reason: z.string().trim().max(500).optional(),
})
/** Les droits sont revérifiés par chaque fonction SQL (require_staff) ; tout est journalisé en base. */
export async function moderate(input: z.input<typeof decision>) {
  return run(decision, input, async ({ kind, id, reason }, db, me) => {
    if (!isStaff(me)) throw new Fail('NOT_ALLOWED')
    const { error } = await (() => {
      switch (kind) {
        case 'listing_ok': case 'listing_no': return db.rpc('review_listing', { p_listing: id, p_approve: kind === 'listing_ok', p_reason: reason })
        case 'onsite': case 'video': return db.rpc('verify_listing_onsite', { p_listing: id, p_method: kind === 'video' ? 'live_video' : 'team_visit' })
        case 'kyc_ok': case 'kyc_no': return db.rpc('review_kyc', { p_kyc: id, p_approve: kind === 'kyc_ok', p_note: reason })
        case 'report_ok': case 'report_no': return db.rpc('resolve_report', { p_report: id, p_uphold: kind === 'report_ok' })
        case 'phone': return db.rpc('verify_phone_manually', { p_user: id })
        case 'suspend': return db.rpc('set_user_suspended', { p_user: id, p_suspended: true })
      }
    })()
    check(error)
    revalidatePath('/admin')
  })
}
/** Lien de 60 secondes vers un fichier privé. L'ouverture est journalisée AVANT de créer le lien. */
export async function openPrivateFile(type: 'kyc' | 'proof' | 'video', id: string) {
  return run(z.object({ type: z.enum(['kyc', 'proof', 'video']), id: uuid }), { type, id }, async (d, db, me) => {
    if (!isStaff(me)) throw new Fail('NOT_ALLOWED')
    check((await db.rpc('log_document_access', { p_type: d.type === 'video' ? 'video' : 'kyc', p_id: d.id })).error)
    const admin = getAdminDb()
    let path: string | null | undefined
    if (d.type === 'video') path = (await admin.from('listing_private_details').select('video_path').eq('listing_id', d.id).maybeSingle()).data?.video_path
    else {
      const { data } = await admin.from('kyc_verifications').select('document_path, ownership_proof_path').eq('id', d.id).maybeSingle()
      path = d.type === 'kyc' ? data?.document_path : data?.ownership_proof_path
    }
    if (!path) throw new Fail('BAD_FILE')
    const { data, error } = await admin.storage.from(d.type === 'video' ? 'listing-videos' : 'kyc-documents').createSignedUrl(path, 60)
    if (error) throw error
    return { url: data.signedUrl }
  })
}
