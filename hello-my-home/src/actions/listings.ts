'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { alertInput, listingInput, reportInput, uuid, type ListingInput } from '@/lib/schemas'
import { getAdminDb } from '@/lib/supabase/admin'
import { check, Fail, run } from './run'

/** Crée ou met à jour un brouillon : partie publique et adresse privée vont dans deux tables distinctes. */
export async function saveListing(id: string | null, input: ListingInput) {
  return run(z.object({ id: uuid.nullable(), input: listingInput }), { id, input }, async (d, db) => {
    const { address_line, door, exact_landmark, exact_lat, exact_lng, ...pub } = d.input
    const secret = { address_line, door, exact_landmark, exact_lat, exact_lng }
    if (d.id) {
      const { data, error } = await db.from('listings').update(pub).eq('id', d.id).select('id')
      check(error)
      if (!data?.length) throw new Fail('NOT_ALLOWED')
      const r = await db.from('listing_private_details').update(secret).eq('listing_id', d.id).select('listing_id')
      check(r.error)
      // Brouillon dont l'adresse n'avait pas pu être enregistrée au premier essai.
      if (!r.data?.length) check((await db.from('listing_private_details').insert({ listing_id: d.id, ...secret })).error)
      revalidatePath(`/listings/${d.id}`)
      return { id: d.id }
    }
    const { data, error } = await db.from('listings').insert(pub).select('id').single()
    check(error)
    check((await db.from('listing_private_details').insert({ listing_id: data!.id, ...secret })).error)
    return { id: data!.id }
  })
}
export async function submitListing(id: string) {
  return run(uuid, id, async (listing, db) => check((await db.rpc('submit_listing', { p_listing: listing })).error))
}
export async function deletePhoto(id: string) {
  return run(uuid, id, async (photo, db, me) => {
    const { data } = await db.from('listing_photos').select('path, listings!inner(owner_id, status)').eq('id', photo).maybeSingle()
    if (!data || data.listings.owner_id !== me.id || ['suspended_review', 'archived'].includes(data.listings.status)) throw new Fail('NOT_ALLOWED')
    const admin = getAdminDb()
    check((await admin.from('listing_photos').delete().eq('id', photo)).error)
    await admin.storage.from('listing-photos').remove([data.path, data.path.replace(/\.webp$/, '_sm.webp')])
  })
}

/** URL d'envoi direct vers l'espace privé (une vidéo dépasse la limite des fonctions serveur). */
export async function createVideoUpload(listingId: string, type: string) {
  return run(z.object({ listingId: uuid, type: z.enum(['video/mp4', 'video/webm', 'video/quicktime']) }), { listingId, type }, async (d, db, me) => {
    await requireOwnEditable(db, d.listingId, me.id)
    const path = `${d.listingId}/${crypto.randomUUID()}.${{ 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }[d.type]}`
    const { data, error } = await getAdminDb().storage.from('listing-videos').createSignedUploadUrl(path)
    if (error) throw error
    return { path, token: data.token }
  })
}
export async function confirmVideo(listingId: string, path: string) {
  return run(z.object({ listingId: uuid, path: z.string().max(120) }), { listingId, path }, async (d, db, me) => {
    await requireOwnEditable(db, d.listingId, me.id)
    if (!new RegExp(`^${d.listingId}/[0-9a-f-]{36}\\.(mp4|webm|mov)$`).test(d.path)) throw new Fail('INVALID')
    const admin = getAdminDb()
    const { data: found } = await admin.storage.from('listing-videos').exists(d.path)
    if (!found) throw new Fail('BAD_FILE')
    check((await admin.from('listing_private_details').update({ video_path: d.path, video_uploaded_at: new Date().toISOString() }).eq('listing_id', d.listingId)).error)
  })
}
type Db = Parameters<Parameters<typeof run>[2]>[1]
async function requireOwnEditable(db: Db, id: string, me: string) {
  const { data } = await db.from('listings').select('owner_id, status').eq('id', id).maybeSingle()
  if (data?.owner_id !== me || ['suspended_review', 'archived'].includes(data.status)) throw new Fail('NOT_ALLOWED')
}

export async function manageListing(id: string, action: 'available' | 'rented' | 'archived' | 'relist' | 'delete') {
  return run(z.object({ id: uuid, action: z.enum(['available', 'rented', 'archived', 'relist', 'delete']) }), { id, action }, async (d, db) => {
    if (d.action === 'available') check((await db.rpc('confirm_availability', { p_listing: d.id })).error)
    else if (d.action === 'delete') {
      const { data: photos } = await db.from('listing_photos').select('path').eq('listing_id', d.id)
      const { data: secret } = await db.from('listing_private_details').select('video_path').eq('listing_id', d.id).maybeSingle()
      const { data, error } = await db.from('listings').delete().eq('id', d.id).select('id')
      check(error)
      if (!data?.length) throw new Fail('NOT_ALLOWED')
      const storage = getAdminDb().storage
      if (photos?.length) await storage.from('listing-photos').remove(photos.flatMap((p) => [p.path, p.path.replace(/\.webp$/, '_sm.webp')]))
      if (secret?.video_path) await storage.from('listing-videos').remove([secret.video_path])
    } else check((await db.rpc('set_listing_state', { p_listing: d.id, p_state: d.action === 'relist' ? 'pending_review' : d.action })).error)
    revalidatePath('/profile')
  })
}

export async function toggleSaved(id: string, saved: boolean) {
  return run(z.object({ id: uuid, saved: z.boolean() }), { id, saved }, async (d, db) => {
    if (!d.saved) return check((await db.from('saved_listings').delete().eq('listing_id', d.id)).error)
    const { error } = await db.from('saved_listings').insert({ listing_id: d.id })
    if (error?.code !== '23505') check(error)
  })
}
export async function reportListing(input: z.input<typeof reportInput>) {
  return run(reportInput, input, async (d, db) =>
    check((await db.from('reports').insert({ listing_id: d.listing, visit_id: d.visit ?? null, reason: d.reason, details: d.details })).error))
}
export async function createAlert(input: Record<string, unknown>) {
  return run(alertInput, input, async (d, db) => {
    check((await db.from('search_alerts').insert(d)).error)
    revalidatePath('/alerts')
  })
}
export async function deleteAlert(id: string) {
  return run(uuid, id, async (alert, db) => {
    check((await db.from('search_alerts').delete().eq('id', alert)).error)
    revalidatePath('/alerts')
  })
}
export async function markNotificationsRead() {
  return run(z.undefined(), undefined, async (_, db) => {
    check((await db.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null)).error)
    revalidatePath('/alerts')
  })
}
