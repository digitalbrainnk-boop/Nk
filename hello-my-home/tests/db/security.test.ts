// Tests d'attaque : on parle directement à l'API Supabase avec la clé publique,
// sans passer par l'application. À lancer UNIQUEMENT sur une base locale.
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { looksLikePaymentRequest } from '@/lib/scam'
import { normalizePlace } from '@/lib/places'
import { beforeAll, describe, expect, it } from 'vitest'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error('Ces tests créent et suspendent des comptes : base locale obligatoire.')
const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, opts)
const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, opts)

type User = { id: string; db: SupabaseClient }
async function newUser(name: string): Promise<User> {
  const email = `${name}-${randomUUID()}@test.local`
  const password = randomUUID()
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: name } })
  if (error) throw error
  const db = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, opts)
  const { error: e2 } = await db.auth.signInWithPassword({ email, password })
  if (e2) throw e2
  return { id: data.user.id, db }
}

const EXACT = { lat: 12.3052, lng: -1.4968 }
const listingInput = {
  title: 'Villa trois chambres test', description: 'Une belle villa pour les tests automatiques.', property_type: 'house',
  country_code: 'BF', city: 'Ouagadougou', neighborhood: "Patte d'Oie", currency: 'XOF', monthly_rent: 150000, deposit: 300000,
  advance: 150000, charges: 5000, visit_fee: 2000, water: 'individual', electricity: 'shared', road: 'dirt', courtyard: 'private',
}
const ok = <T extends { error: unknown }>(r: T) => { expect(r.error).toBeNull(); return r }

async function draft(owner: User) {
  const l = ok(await owner.db.from('listings').insert(listingInput).select('id').single())
  const id = l.data!.id as string
  ok(await owner.db.from('listing_private_details').insert({ listing_id: id, address_line: 'Rue 15.42', door: '7', exact_lat: EXACT.lat, exact_lng: EXACT.lng }))
  return id
}
async function addPhotos(id: string) {
  ok(await admin.from('listing_photos').insert(['exterior', 'living_room', 'bedroom', 'kitchen'].map((category, position) => ({
    listing_id: id, category, position, path: `${id}/${category}.webp`, width: 10, height: 10,
    phash: [...randomUUID().replaceAll('-', '')].slice(0, 16).map((c) => parseInt(c, 16).toString(2).padStart(4, '0')).join(''),
  }))))
}
async function published(owner: User) {
  const id = await draft(owner)
  await addPhotos(id)
  ok(await owner.db.rpc('submit_listing', { p_listing: id }))
  ok(await staff.db.rpc('review_listing', { p_listing: id, p_approve: true }))
  return id
}
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString()

let owner: User, tenant: User, stranger: User, staff: User
beforeAll(async () => {
  ;[owner, tenant, stranger, staff] = await Promise.all([newUser('Owner'), newUser('Tenant'), newUser('Stranger'), newUser('Staff')])
  ok(await admin.from('profiles').update({ role: 'moderator' }).eq('id', staff.id))
  ok(await owner.db.from('profiles').update({ avatar_path: `${owner.id}/a.webp`, advertiser_type: 'owner' }).eq('id', owner.id))
  ok(await owner.db.from('profile_private').update({ contact_phone: '+22670112233' }).eq('user_id', owner.id))
})

describe('publication', () => {
  it('exige 4 pièces, puis une validation humaine', async () => {
    const id = await draft(owner)
    expect((await owner.db.rpc('submit_listing', { p_listing: id })).error?.message).toBe('PHOTOS_REQUIRED')
    await addPhotos(id)
    ok(await owner.db.rpc('submit_listing', { p_listing: id }))
    expect((await anon.from('listings').select('id').eq('id', id)).data).toEqual([])
    expect((await owner.db.rpc('review_listing', { p_listing: id, p_approve: true })).error).not.toBeNull()
    ok(await staff.db.rpc('review_listing', { p_listing: id, p_approve: true }))
    const { data } = await anon.from('listings').select('*').eq('id', id).single()
    expect(Number(data.total_move_in)).toBe(607000)
    const km = Math.hypot((data.approx_lat - EXACT.lat) * 111.32, (data.approx_lng - EXACT.lng) * 111.32 * Math.cos((EXACT.lat * Math.PI) / 180))
    expect(km).toBeGreaterThan(0.14)
    expect(km).toBeLessThan(0.46)
    // Changer le prix après coup renvoie en modération
    ok(await owner.db.from('listings').update({ monthly_rent: 90000 }).eq('id', id))
    expect((await owner.db.from('listings').select('status').eq('id', id).single()).data?.status).toBe('pending_review')
  })
  it('refuse les champs réservés et les frais de visite excessifs', async () => {
    expect((await owner.db.from('listings').insert({ ...listingInput, status: 'published' })).error?.code).toBe('42501')
    const id = await draft(owner)
    for (const patch of [{ status: 'published' }, { onsite_verified_at: inDays(0) }, { is_sponsored: true }, { approx_lat: 1 }, { owner_id: tenant.id }])
      expect((await owner.db.from('listings').update(patch).eq('id', id)).error?.code).toBe('42501')
    expect((await owner.db.from('listings').update({ visit_fee: 20000 }).eq('id', id)).error?.message).toBe('VISIT_FEE_TOO_HIGH')
    expect((await owner.db.from('listing_photos').insert({ listing_id: id })).error?.code).toBe('42501')
  })
  it("n'est modifiable que par son auteur", async () => {
    const id = await published(owner)
    expect((await stranger.db.from('listings').update({ title: 'Piratage de titre' }).eq('id', id).select('id')).data).toEqual([])
    expect((await stranger.db.from('listings').delete().eq('id', id).select('id')).data).toEqual([])
    expect((await owner.db.from('listings').delete().eq('id', id).select('id')).data).toEqual([])
  })
})

describe('données privées', () => {
  it("adresse, téléphone et rôle ne sortent jamais par l'API publique", async () => {
    const id = await published(owner)
    for (const t of ['listing_private_details', 'profile_private', 'kyc_verifications', 'audit_logs', 'visit_requests', 'messages', 'reports', 'notifications', 'search_alerts', 'saved_listings'])
      expect((await anon.from(t).select('*')).error, t).not.toBeNull()
    expect((await stranger.db.from('listing_private_details').select('*').eq('listing_id', id)).data).toEqual([])
    expect((await stranger.db.from('profile_private').select('*').eq('user_id', owner.id)).data).toEqual([])
    expect((await anon.from('profiles').select('role')).error?.code).toBe('42501')
    expect((await stranger.db.from('profiles').select('id').eq('id', tenant.id)).data).toEqual([])
    expect((await stranger.db.from('audit_logs').select('*')).data).toEqual([])
    expect(JSON.stringify((await anon.from('listings').select('*').eq('id', id)).data)).not.toContain('Rue 15.42')
  })
  it('pas de promotion ni de badge auto-attribués', async () => {
    for (const patch of [{ role: 'admin' }, { kyc_verified: true }, { trust_level: 2 }, { phone_verified: true }, { is_suspended: false }])
      expect((await stranger.db.from('profiles').update(patch).eq('id', stranger.id)).error?.code).toBe('42501')
    expect((await stranger.db.from('profile_private').update({ verified_phone: '+22670000000' }).eq('user_id', stranger.id)).error?.code).toBe('42501')
    expect((await stranger.db.from('profiles').update({ avatar_path: `${owner.id}/a.webp` }).eq('id', stranger.id)).error).not.toBeNull()
  })
  it('changer de numéro retire le badge téléphone', async () => {
    const u = await newUser('Phone')
    ok(await u.db.from('profile_private').update({ contact_phone: '+22671000001' }).eq('user_id', u.id))
    ok(await u.db.from('profiles').update({ avatar_path: `${u.id}/a.webp` }).eq('id', u.id))
    ok(await staff.db.rpc('verify_phone_manually', { p_user: u.id }))
    const level = async () => (await u.db.from('profiles').select('trust_level').eq('id', u.id).single()).data?.trust_level
    expect(await level()).toBe(1)
    ok(await u.db.from('profile_private').update({ contact_phone: '+22671000002' }).eq('user_id', u.id))
    expect(await level()).toBe(0)
  })
  it('fonctions équipe et serveur interdites aux autres', async () => {
    const x = randomUUID()
    for (const [fn, args] of [['review_kyc', { p_kyc: x, p_approve: true }], ['resolve_report', { p_report: x, p_uphold: true }], ['set_user_suspended', { p_user: owner.id, p_suspended: true }],
      ['verify_phone_manually', { p_user: stranger.id }], ['listing_risk_signals', { p_listing: x }], ['log_document_access', { p_type: 'kyc', p_id: x }], ['verify_listing_onsite', { p_listing: x, p_method: 'team_visit' }]] as const)
      expect((await stranger.db.rpc(fn, args)).error?.message, fn).toBe('NOT_ALLOWED')
    expect((await stranger.db.rpc('check_rate_limit', { p_bucket: 'x', p_max: 1, p_seconds: 60 })).error?.code).toBe('42501')
    expect((await anon.rpc('my_account')).error?.code).toBe('42501')
  })
  it('stockage : aucun dépôt ni lecture directs', async () => {
    const blob = new Blob(['x'], { type: 'image/webp' })
    for (const b of ['listing-photos', 'avatars', 'kyc-documents', 'listing-videos'])
      expect((await stranger.db.storage.from(b).upload(`${stranger.id}/x.webp`, blob)).error, b).not.toBeNull()
    ok(await admin.storage.from('kyc-documents').upload(`${owner.id}/id.webp`, blob, { upsert: true }))
    for (const u of [anon, stranger.db, owner.db]) expect((await u.storage.from('kyc-documents').download(`${owner.id}/id.webp`)).error).not.toBeNull()
  })
  it("le journal d'audit est en ajout seul, même pour le serveur", async () => {
    expect((await admin.from('audit_logs').delete().gt('id', 0)).error?.code).toBe('42501')
    expect((await admin.from('audit_logs').update({ action: 'x' }).gt('id', 0)).error?.code).toBe('42501')
  })
})

describe('visite protégée', () => {
  it('révélation progressive, prix figé, avis après visite', async () => {
    const id = await published(owner)
    const { data: visit } = ok(await tenant.db.rpc('request_visit', { p_listing: id, p_at: inDays(2) }))
    expect((await tenant.db.rpc('request_visit', { p_listing: id, p_at: inDays(3) })).error?.message).toBe('VISIT_EXISTS')
    expect((await tenant.db.rpc('reveal_contact', { p_visit: visit })).error?.message).toBe('VISIT_NOT_CONFIRMED')
    ok(await tenant.db.rpc('update_visit', { p_visit: visit, p_action: 'confirm' })) // seul, il ne peut rien débloquer
    expect((await tenant.db.rpc('reveal_contact', { p_visit: visit })).error?.message).toBe('VISIT_NOT_CONFIRMED')
    expect((await tenant.db.from('visit_requests').update({ status: 'confirmed' }).eq('id', visit)).error?.code).toBe('42501')
    // Contre-proposition : il faut l'accord de l'autre
    ok(await owner.db.rpc('update_visit', { p_visit: visit, p_action: 'propose', p_at: inDays(4) }))
    expect((await owner.db.rpc('reveal_contact', { p_visit: visit })).error?.message).toBe('VISIT_NOT_CONFIRMED')
    ok(await tenant.db.rpc('update_visit', { p_visit: visit, p_action: 'confirm' }))
    const { data: contact } = ok(await tenant.db.rpc('reveal_contact', { p_visit: visit }))
    expect(contact).toMatchObject({ phone: '+22670112233', address: 'Rue 15.42', lat: EXACT.lat })
    expect((await stranger.db.rpc('reveal_contact', { p_visit: visit })).error).not.toBeNull()
    const { data: log } = await staff.db.from('audit_logs').select('actor_id').eq('action', 'contact.revealed').eq('entity_id', visit)
    expect(log).toEqual([{ actor_id: tenant.id }])

    ok(await owner.db.from('listings').update({ monthly_rent: 200000 }).eq('id', id))
    expect((await tenant.db.from('visit_requests').select('price_snapshot').eq('id', visit).single()).data?.price_snapshot.monthly_rent).toBe(150000)

    expect((await tenant.db.from('reviews').insert({ visit_id: visit, rating: 5 })).error?.message).toBe('VISIT_NOT_COMPLETED')
    expect((await tenant.db.rpc('update_visit', { p_visit: visit, p_action: 'complete' })).error?.message).toBe('VISIT_NOT_YET')
    ok(await admin.from('visit_requests').update({ scheduled_at: inDays(-1) }).eq('id', visit))
    ok(await tenant.db.rpc('update_visit', { p_visit: visit, p_action: 'complete' }))
    expect((await owner.db.from('reviews').insert({ visit_id: visit, rating: 5 })).error).not.toBeNull()
    ok(await tenant.db.from('reviews').insert({ visit_id: visit, rating: 4, comment: 'Conforme' }))
    expect((await anon.from('profiles').select('rating_avg, rating_count, response_rate').eq('id', owner.id).single()).data).toEqual({ rating_avg: 4, rating_count: 1, response_rate: 100 })
  })
})

describe('messagerie', () => {
  it('détecte les demandes d’argent, masque les numéros, cloisonne les fils', async () => {
    const id = await published(owner)
    const send = (u: User, body: string, t = tenant.id) => u.db.from('messages').insert({ listing_id: id, tenant_id: t, body })
    expect((await send(owner, 'Bonjour, ça vous intéresse ?')).error?.message).toBe('NOT_ALLOWED') // pas de démarchage
    ok(await send(tenant, 'Bonjour, le loyer est bien de 150 000 FCFA ?'))
    ok(await send(owner, 'Oui. Appelez-moi au 70 11 22 33'))
    ok(await send(owner, 'Envoyez la caution par Orange Money pour réserver'))
    ok(await send(owner, 'Loyer 1 500 000 FCFA et caution 10 000 000 FCFA'))
    const { data } = await tenant.db.from('messages').select('body, flagged, contact_masked').eq('listing_id', id).order('created_at')
    expect(data![0]).toEqual({ body: 'Bonjour, le loyer est bien de 150 000 FCFA ?', flagged: false, contact_masked: false })
    expect(data![1]!.body).toBe('Oui. Appelez-moi au ••••••••')
    expect(data![2]!.flagged).toBe(true)
    expect(data![3]!.contact_masked).toBe(false)
    expect((await stranger.db.from('messages').select('id').eq('listing_id', id)).data).toEqual([])
    expect((await send(stranger, 'Je m’incruste')).error?.message).toBe('NOT_ALLOWED')
    expect((await staff.db.from('messages').select('id').eq('listing_id', id)).data).toHaveLength(1)
  })
  it('limite le débit même en contournant le site', async () => {
    const id = await published(owner)
    const u = await newUser('Spammer')
    const res = await Promise.all(Array.from({ length: 45 }, (_, i) => u.db.from('messages').insert({ listing_id: id, tenant_id: u.id, body: `msg ${i}` })))
    const passed = res.filter((r) => !r.error).length
    expect(passed).toBeGreaterThanOrEqual(20)
    expect(passed).toBeLessThanOrEqual(40) // au pire, à cheval sur deux fenêtres d'une minute
    expect(res.some((r) => r.error?.message === 'RATE_LIMITED')).toBe(true)
  })
})

describe('règles dupliquées navigateur / base', () => {
  it('détection d’argent et normalisation des lieux donnent le même résultat', async () => {
    const id = await published(owner)
    const u = await newUser('Parity')
    const phrases = ['Payez les frais par Wave', 'Vous pouvez verser l’avance', 'La caution avant la visite svp', 'Bonjour !', 'Le loyer est de 90 000 FCFA', 'Send me the money', 'C’est meublé ?', 'Déposez la somme demain', 'On se voit à 10h', 'Pay the rent now', 'La vague (wave) est belle', 'Transférez-moi 200 euros']
    for (const body of phrases) ok(await u.db.from('messages').insert({ listing_id: id, tenant_id: u.id, body }))
    const { data } = await u.db.from('messages').select('body, flagged').eq('listing_id', id)
    for (const m of data!) expect(m.flagged, m.body).toBe(looksLikePaymentRequest(m.body))
    const cities = ["N'Djaména", 'Sacré-Cœur', 'São Paulo', 'Köln/Süd', '東京', 'Patte d’Oie', 'Łódź', 'Straße 9', 'Tromsø', 'Đà Nẵng']
    ok(await u.db.from('search_alerts').insert(cities.map((city) => ({ country_code: 'BF', city, currency: 'XOF' }))))
    const { data: rows } = await u.db.from('search_alerts').select('city, city_key')
    for (const r of rows!) expect(r.city_key, r.city).toBe(normalizePlace(r.city))
  })
})

describe('signalements et alertes', () => {
  it('3 signalements graves distincts suspendent l’annonce', async () => {
    const id = await published(owner)
    const users = await Promise.all([newUser('R1'), newUser('R2'), newUser('R3')])
    const report = (u: User) => u.db.from('reports').insert({ listing_id: id, reason: 'money_before_visit' })
    expect((await report(owner)).error).not.toBeNull()
    ok(await report(users[0]))
    expect((await report(users[0])).error?.code).toBe('23505')
    ok(await report(users[1]))
    expect((await anon.from('listings').select('id').eq('id', id)).data).toHaveLength(1)
    ok(await report(users[2]))
    expect((await anon.from('listings').select('id').eq('id', id)).data).toEqual([])
    expect((await owner.db.from('reports').select('id')).data).toEqual([]) // l'annonceur ne voit pas qui
    expect((await staff.db.from('audit_logs').select('id').eq('action', 'listing.auto_suspended').eq('entity_id', id)).data).toHaveLength(1)
    expect((await owner.db.rpc('set_listing_state', { p_listing: id, p_state: 'archived' })).error).not.toBeNull()
  })
  it('alerte quartier avec conversion de devise et sans accents', async () => {
    const u = await newUser('Alert')
    ok(await u.db.from('search_alerts').insert([
      { country_code: 'BF', city: 'OUAGADOUGOU', neighborhood: 'patte d’oie', max_rent: 300, currency: 'EUR' }, // ≈ 196 700 XOF
      { country_code: 'BF', city: 'Ouagadougou', max_rent: 100, currency: 'EUR' },
    ]))
    const id = await published(owner)
    const { data } = await u.db.from('notifications').select('kind, listing_id')
    expect(data).toEqual([{ kind: 'alert_match', listing_id: id }])
  })
  it('un compte suspendu ne peut plus rien publier et ses annonces disparaissent', async () => {
    const u = await newUser('Bad')
    ok(await u.db.from('profiles').update({ avatar_path: `${u.id}/a.webp`, advertiser_type: 'agent' }).eq('id', u.id))
    ok(await u.db.from('profile_private').update({ contact_phone: '+22671000009' }).eq('user_id', u.id))
    const id = await published(u)
    ok(await staff.db.rpc('set_user_suspended', { p_user: u.id, p_suspended: true }))
    expect((await anon.from('listings').select('id').eq('id', id)).data).toEqual([])
    expect((await u.db.from('listings').insert(listingInput)).error?.code).toBe('42501')
  })
})
