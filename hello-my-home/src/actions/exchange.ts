'use server'
import { revalidatePath } from 'next/cache'
import { messageInput, reviewInput, visitInput, visitUpdate } from '@/lib/schemas'
import type { z } from 'zod'
import { uuid } from '@/lib/schemas'
import type { Tables } from '@/lib/types'
import { check, run } from './run'

// Les colonnes manquantes (destinataire, annonce notée…) sont remplies par la base, jamais par le client.
type Insert<T extends keyof Tables> = Tables[T]['Insert']

export type Contact = { phone: string | null; whatsapp: string | null; address: string; door: string | null; landmark: string | null; lat: number; lng: number }

export async function requestVisit(input: z.input<typeof visitInput>) {
  return run(visitInput, input, async (d, db) => {
    const { data, error } = await db.rpc('request_visit', { p_listing: d.listing, p_at: d.at, p_note: d.note ?? undefined })
    check(error)
    return { id: data as string }
  })
}
export async function updateVisit(input: z.input<typeof visitUpdate>) {
  return run(visitUpdate, input, async (d, db) => {
    check((await db.rpc('update_visit', { p_visit: d.visit, p_action: d.action, p_at: d.at })).error)
    revalidatePath(`/visits/${d.visit}`)
  })
}
/** Adresse et téléphone : la base vérifie la visite, limite à 20 par jour et journalise. */
export async function revealContact(visit: string) {
  return run(uuid, visit, async (id, db) => {
    const { data, error } = await db.rpc('reveal_contact', { p_visit: id })
    check(error)
    return { contact: data as Contact }
  })
}
export async function sendMessage(input: z.input<typeof messageInput>) {
  return run(messageInput, input, async (d, db) => {
    check((await db.from('messages').insert({ listing_id: d.listing, tenant_id: d.tenant, body: d.body } as Insert<'messages'>)).error)
    revalidatePath(`/messages/${d.listing}/${d.tenant}`)
  })
}
export async function sendReview(input: z.input<typeof reviewInput>) {
  return run(reviewInput, input, async (d, db) => {
    check((await db.from('reviews').insert({ visit_id: d.visit, rating: d.rating, comment: d.comment } as Insert<'reviews'>)).error)
    revalidatePath(`/visits/${d.visit}`)
  })
}
