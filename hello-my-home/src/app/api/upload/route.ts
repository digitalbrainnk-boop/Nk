import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { cleanAvatar, cleanImage, isPdf, perceptualHash } from '@/lib/images'
import { allow } from '@/lib/rate-limit'
import { KYC_DOCUMENTS, PHOTO_CATEGORIES, uuid } from '@/lib/schemas'
import { getAccount } from '@/lib/session'
import { getAdminDb } from '@/lib/supabase/admin'
import { getDb } from '@/lib/supabase/server'

export const maxDuration = 30
const MAX_BYTES = 4_200_000 // sous la limite de 4,5 Mo des fonctions Vercel ; le navigateur compresse avant
const MAX_PHOTOS = 20
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status })

const fields = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('photo'), listing: uuid, category: z.enum(PHOTO_CATEGORIES), live: z.enum(['0', '1']) }),
  z.object({ kind: z.literal('avatar') }),
  z.object({ kind: z.literal('kyc'), document_type: z.enum(KYC_DOCUMENTS) }),
])

/** Unique porte d'entrée des images : tout est décodé, ré-encodé (donc sans EXIF/GPS), puis stocké. */
export async function POST(request: NextRequest) {
  // Anti-CSRF : contrairement aux Server Actions, une route n'a pas ce contrôle d'office.
  const origin = request.headers.get('origin')
  if (!origin || new URL(origin).host !== request.headers.get('host')) return fail('NOT_ALLOWED', 403)
  if (Number(request.headers.get('content-length') ?? Infinity) > MAX_BYTES) return fail('BAD_FILE', 413)
  const account = await getAccount()
  if (!account) return fail('LOGIN', 401)
  if (account.is_suspended) return fail('NOT_ALLOWED', 403)
  if (!(await allow('upload', account.id, 80, 3600))) return fail('RATE_LIMITED', 429)

  try {
    const form = await request.formData()
    const parsed = fields.safeParse(Object.fromEntries([...form].filter(([, v]) => typeof v === 'string')))
    const file = form.get('file')
    if (!parsed.success || !(file instanceof File) || !file.size) return fail('INVALID')
    const input = Buffer.from(await file.arrayBuffer())
    const admin = getAdminDb()
    const put = async (bucket: string, path: string, body: Buffer, contentType: string) => {
      const { error } = await admin.storage.from(bucket).upload(path, body, { contentType, cacheControl: '31536000' })
      if (error) throw error
    }

    if (parsed.data.kind === 'avatar') {
      const path = `${account.id}/${crypto.randomUUID()}.webp`
      await put('avatars', path, await image(() => cleanAvatar(input)), 'image/webp')
      const { error } = await (await getDb()).from('profiles').update({ avatar_path: path }).eq('id', account.id)
      if (error) throw error
      if (account.avatar_path) await admin.storage.from('avatars').remove([account.avatar_path])
      revalidatePath('/profile')
      return NextResponse.json({ ok: true, path })
    }

    if (parsed.data.kind === 'kyc') {
      const store = async (buf: Buffer) => {
        const pdf = isPdf(buf)
        const path = `${account.id}/${crypto.randomUUID()}.${pdf ? 'pdf' : 'webp'}`
        const body = pdf ? buf : (await image(() => cleanImage(buf, 2400, 85))).data
        await put('kyc-documents', path, body, pdf ? 'application/pdf' : 'image/webp')
        return path
      }
      const db = await getDb()
      const { data: pending } = await db.from('kyc_verifications').select('id').eq('status', 'pending').eq('user_id', account.id).limit(1)
      if (pending?.length) return fail('DUPLICATE', 409)
      if (!(await allow('kyc', account.id, 5, 86400))) return fail('RATE_LIMITED', 429)
      const proof = form.get('proof')
      const document_path = await store(input)
      const ownership_proof_path = proof instanceof File && proof.size ? await store(Buffer.from(await proof.arrayBuffer())) : null
      const { error } = await admin.from('kyc_verifications').insert({ user_id: account.id, document_type: parsed.data.document_type, document_path, ownership_proof_path })
      if (error) {
        await admin.storage.from('kyc-documents').remove([document_path, ...(ownership_proof_path ? [ownership_proof_path] : [])])
        throw error
      }
      revalidatePath('/profile')
      return NextResponse.json({ ok: true })
    }

    const { listing, category, live } = parsed.data
    const { data: l } = await (await getDb()).from('listings').select('owner_id, status, listing_photos(position)').eq('id', listing).maybeSingle()
    if (l?.owner_id !== account.id || ['suspended_review', 'archived'].includes(l.status)) return fail('NOT_ALLOWED', 403)
    if (l.listing_photos.length >= MAX_PHOTOS) return fail('INVALID')
    const [full, small, phash] = await image(() => Promise.all([cleanImage(input, 1600), cleanImage(input, 640, 68), perceptualHash(input)]))
    const path = `${listing}/${crypto.randomUUID()}.webp`
    const smallPath = path.replace('.webp', '_sm.webp')
    await Promise.all([put('listing-photos', path, full.data, 'image/webp'), put('listing-photos', smallPath, small.data, 'image/webp')])
    const { data: row, error } = await admin.from('listing_photos').insert({
      listing_id: listing, path, category, position: Math.max(-1, ...l.listing_photos.map((p) => p.position)) + 1,
      width: full.width, height: full.height, captured_live: live === '1', phash,
    }).select('id, path, category, position, width, height, captured_live, created_at').single()
    if (error) {
      await admin.storage.from('listing-photos').remove([path, smallPath])
      throw error
    }
    return NextResponse.json({ ok: true, photo: row })
  } catch (e) {
    if (e instanceof BadImage) return fail('BAD_FILE')
    console.error('upload', e)
    return fail('GENERIC', 500)
  }
}
class BadImage extends Error {}
async function image<T>(fn: () => Promise<T>) {
  try { return await fn() } catch { throw new BadImage() }
}
