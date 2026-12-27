/**
 * Données de démonstration — JAMAIS en production.
 *   npm run seed            crée les comptes et annonces de test
 *   npm run seed -- --clean les supprime
 * Tous les comptes utilisent le domaine réservé « @seed.hellomyhome.test » : c'est ainsi que
 * --clean les retrouve, et c'est la seule chose qu'il supprime.
 */
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import type { Database } from '../src/lib/database.types'
import { perceptualHash } from '../src/lib/images'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const key = process.env.SUPABASE_SECRET_KEY ?? ''
const isLocal = /\/\/(127\.0\.0\.1|localhost)[:/]/.test(`${url}/`)
if (process.env.SEED_CONFIRM !== 'yes' || process.env.VERCEL_ENV === 'production' || (!isLocal && process.env.SEED_REMOTE_PROJECT !== new URL(url).hostname.split('.')[0])) {
  console.error('Refusé. Mettez SEED_CONFIRM=yes et, pour un projet hébergé de TEST, SEED_REMOTE_PROJECT=<référence du projet>.')
  process.exit(1)
}
const db = createClient<Database>(url, key, { auth: { persistSession: false } })
const DOMAIN = '@seed.hellomyhome.test'
function must<R extends { data: unknown; error: { message: string } | null }>(r: R) {
  if (r.error) throw new Error(r.error.message)
  return r.data as NonNullable<Extract<R, { error: null }>['data']>
}

async function clean() {
  for (;;) {
    const { users } = must(await db.auth.admin.listUsers({ perPage: 1000 }))
    const seeded = users.filter((u) => u.email?.endsWith(DOMAIN))
    if (!seeded.length) return
    for (const u of seeded) {
      const listings = must(await db.from('listings').select('id, listing_photos(path)').eq('owner_id', u.id))
      const paths = listings.flatMap((l) => l.listing_photos.flatMap((p) => [p.path, p.path.replace('.webp', '_sm.webp')]))
      if (paths.length) await db.storage.from('listing-photos').remove(paths)
      const { data: avatars } = await db.storage.from('avatars').list(u.id)
      if (avatars?.length) await db.storage.from('avatars').remove(avatars.map((a) => `${u.id}/${a.name}`))
      const { error } = await db.auth.admin.deleteUser(u.id)
      if (error) throw error
    }
  }
}

// ───────────── Illustrations : dessins évidents, pour qu'on ne les prenne pas pour de vraies photos ─────────────
type Room = Database['public']['Enums']['photo_category']
const TONES = [['#e9d9bf', '#b8895a', '#7a4a2b'], ['#d5e3dc', '#6e9c86', '#2f5d4b'], ['#dfe4ee', '#8396b8', '#3c4f73'], ['#f0ddd2', '#c98568', '#7d4030'], ['#ece6cf', '#b3a25c', '#5f5526']]
function scene(room: Room, n: number) {
  const [wall, mid, dark] = TONES[n % TONES.length]! as [string, string, string]
  const v = (n * 53) % 160
  const window = (x: number) => `<rect x="${x}" y="150" width="230" height="260" fill="#bfe0ee" stroke="#fff" stroke-width="16"/><path d="M${x + 115} 150v260M${x} 280h230" stroke="#fff" stroke-width="10"/>`
  const inside = `<rect width="1200" height="900" fill="${wall}"/><path d="M0 650h1200v250H0z" fill="${mid}" opacity=".55"/>`
  const art: Record<Room, string> = {
    exterior: `<rect width="1200" height="900" fill="#bfe0ee"/><circle cx="${900 + v}" cy="150" r="60" fill="#f7d774"/><path d="M0 640h1200v260H0z" fill="#d1a878"/><path d="M${200 + v} 330h700v330H${200 + v}z" fill="${wall}"/><path d="M${150 + v} 340 ${550 + v} 170l400 170z" fill="${dark}"/><path d="M${490 + v} 450h120v210h-120z" fill="${mid}"/><path d="M${270 + v} 430h140v110h-140zM${690 + v} 430h140v110h-140z" fill="#fff" stroke="${dark}" stroke-width="8"/><path d="M90 640V380" stroke="#6b4a2f" stroke-width="22"/><circle cx="90" cy="350" r="95" fill="#4d8a57"/>`,
    living_room: `${inside}${window(130 + v)}<rect x="${480 + v / 2}" y="480" width="560" height="190" rx="36" fill="${dark}"/><rect x="${510 + v / 2}" y="420" width="500" height="150" rx="30" fill="${mid}"/><ellipse cx="560" cy="790" rx="270" ry="52" fill="#fff" opacity=".6"/>`,
    bedroom: `${inside}${window(830 - v)}<rect x="${120 + v}" y="400" width="600" height="190" rx="22" fill="${dark}"/><rect x="${120 + v}" y="520" width="600" height="200" rx="22" fill="#fff"/><rect x="${160 + v}" y="475" width="220" height="90" rx="28" fill="${wall}" stroke="${mid}" stroke-width="6"/><path d="M${120 + v} 610h600v110H${120 + v}z" fill="${mid}"/>`,
    kitchen: `${inside}<path d="M80 130h${620 + v}v170H80z" fill="${dark}"/><path d="M80 500h1040v230H80z" fill="${dark}"/><path d="M60 470h1080v40H60z" fill="#fff"/>${window(850)}<rect x="${220 + v}" y="430" width="200" height="40" rx="8" fill="#444"/>`,
    bathroom: `${inside}<path d="M0 0h1200v420H0z" fill="#fff" opacity=".5"/><rect x="${150 + v}" y="140" width="250" height="290" rx="20" fill="#d9eef5" stroke="${dark}" stroke-width="10"/><rect x="${130 + v}" y="500" width="290" height="80" rx="30" fill="#fff"/><path d="M780 120v300" stroke="#888" stroke-width="14"/><circle cx="780" cy="120" r="46" fill="#aaa"/><rect x="640" y="690" width="340" height="50" fill="#fff"/>`,
    yard_access: `<rect width="1200" height="900" fill="#bfe0ee"/><path d="M0 330h1200v230H0z" fill="${wall}"/><path d="M0 560h1200v340H0z" fill="#cfa676"/><path d="M${430 + v} 280h270v300H${430 + v}z" fill="${dark}"/><path d="M${430 + v} 900 ${500 + v} 580h130l140 320z" fill="#e8cfa9"/>`,
    meters: `${inside}<rect x="${330 + v}" y="180" width="380" height="480" rx="20" fill="#f4f4f4" stroke="#777" stroke-width="10"/><rect x="${400 + v}" y="260" width="240" height="90" fill="#233"/><text x="${520 + v}" y="325" font-size="58" fill="#7f7" text-anchor="middle" font-family="monospace">0${1200 + n * 37}</text>`,
    other: inside,
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">${art[room]}</svg>`)
}

type Listing = Omit<Database['public']['Tables']['listings']['Insert'], 'owner_id' | 'status'> & { by: string; at: [number, number]; street: string; verified?: 'live_video' | 'team_visit'; daysAgo?: number }
const OWNERS = [
  { key: 'aminata', name: 'Aminata Ouédraogo', type: 'owner', phone: '+22670000101', kyc: true, bio: 'Je loue deux villas familiales à Ouagadougou.' },
  { key: 'faso', name: 'Agence Faso Habitat', type: 'agency', phone: '+22670000102', kyc: true, bio: 'Agence de location à Ouagadougou et Bobo-Dioulasso.' },
  { key: 'moussa', name: 'Moussa Traoré', type: 'agent', phone: '+22670000103', kyc: false, bio: 'Démarcheur à Bobo-Dioulasso.' },
  { key: 'awa', name: 'Awa Koné', type: 'owner', phone: '+2250700000104', kyc: true, bio: null },
  { key: 'claire', name: 'Claire Martin', type: 'owner', phone: '+33600000105', kyc: true, bio: null },
  { key: 'marc', name: 'Marc Tremblay', type: 'owner', phone: '+15140000106', kyc: false, bio: null },
] as const
const today = (n = 0) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
const BF = { country_code: 'BF', currency: 'XOF' }
const LISTINGS: Listing[] = [
  { by: 'aminata', ...BF, city: 'Ouagadougou', neighborhood: 'Ouaga 2000', at: [12.3095, -1.5042], street: 'Rue 15.401', public_landmark: 'Près du Mémorial des Héros nationaux', title: 'Villa 4 chambres avec grande cour', description: 'Villa récente et lumineuse dans une rue calme. Quatre chambres climatisées, grand salon, cuisine équipée et place pour deux voitures. Forage de secours en cas de coupure.', property_type: 'house', monthly_rent: 450000, deposit: 900000, advance: 450000, charges: 15000, bedrooms: 4, living_rooms: 2, bathrooms: 3, surface_m2: 320, water: 'individual', electricity: 'individual', road: 'paved', courtyard: 'private', nearby: ['main_road', 'school', 'hospital'], min_duration_months: 12, available_from: today(), verified: 'team_visit', daysAgo: 1 },
  { by: 'faso', ...BF, city: 'Ouagadougou', neighborhood: "Patte d'Oie", at: [12.3316, -1.5121], street: 'Avenue Bassawarga, rue 14.22', public_landmark: 'À 300 m de l’échangeur', title: 'Appartement 2 chambres au premier étage', description: 'Appartement propre avec balcon, carrelé partout. Deux chambres avec placards, salon et cuisine intérieure. Gardien commun à la cour.', property_type: 'apartment', monthly_rent: 150000, deposit: 300000, advance: 150000, charges: 5000, agency_fee: 75000, visit_fee: 2000, bedrooms: 2, living_rooms: 1, bathrooms: 1, surface_m2: 85, water: 'shared', electricity: 'individual', road: 'paved', courtyard: 'shared', nearby: ['main_road', 'market', 'transport'], min_duration_months: 6, available_from: today(3), verified: 'live_video', daysAgo: 2 },
  { by: 'faso', ...BF, city: 'Ouagadougou', neighborhood: 'Dassasgho', at: [12.3795, -1.4752], street: 'Rue 28.257', public_landmark: 'Près du marché de Dassasgho', title: 'Studio meublé pour étudiant ou stagiaire', description: 'Studio meublé avec lit, bureau, ventilateur et coin cuisine. Douche interne. Idéal pour une arrivée rapide à Ouagadougou.', property_type: 'studio', monthly_rent: 65000, deposit: 65000, advance: 65000, bedrooms: 1, bathrooms: 1, surface_m2: 24, furnished: true, water: 'shared', electricity: 'individual', road: 'dirt', courtyard: 'shared', nearby: ['market', 'school', 'transport'], available_from: today(), daysAgo: 0 },
  { by: 'moussa', ...BF, city: 'Bobo-Dioulasso', neighborhood: 'Secteur 22', at: [11.1602, -4.3215], street: 'Rue 22.118', public_landmark: 'Derrière le lycée', title: 'Mini-villa 2 chambres, cour unique', description: 'Mini-villa dans une cour fermée avec un manguier. Deux chambres, un salon, douche interne et cuisine externe.', property_type: 'house', monthly_rent: 75000, deposit: 150000, advance: 75000, bedrooms: 2, living_rooms: 1, bathrooms: 1, water: 'individual', electricity: 'individual', road: 'dirt', courtyard: 'private', nearby: ['school', 'market'], min_duration_months: 6, available_from: today(5), daysAgo: 4 },
  { by: 'moussa', ...BF, city: 'Bobo-Dioulasso', neighborhood: 'Sarfalao', at: [11.1489, -4.2787], street: 'Rue 17.45', public_landmark: 'Près de la mairie', title: 'Chambre-salon à petit prix', description: 'Entrer-coucher propre dans une cour commune de trois familles. Eau partagée et sous-compteur électrique.', property_type: 'room', monthly_rent: 25000, deposit: 50000, advance: 25000, bedrooms: 1, living_rooms: 1, bathrooms: 1, water: 'shared', electricity: 'shared', road: 'dirt', courtyard: 'shared', nearby: ['market', 'transport'], available_from: today(), daysAgo: 20 },
  { by: 'awa', country_code: 'CI', currency: 'XOF', city: 'Abidjan', neighborhood: 'Cocody', at: [5.3599, -3.9861], street: 'Rue des Jardins, lot 112', public_landmark: 'Près du CHU', title: 'Appartement 3 pièces sécurisé', description: 'Trois pièces au deuxième étage d’une résidence gardée, avec parking. Cuisine équipée, deux salles d’eau et balcon.', property_type: 'apartment', monthly_rent: 280000, deposit: 560000, advance: 280000, charges: 20000, bedrooms: 2, living_rooms: 1, bathrooms: 2, surface_m2: 95, water: 'individual', electricity: 'individual', road: 'paved', courtyard: 'none', nearby: ['hospital', 'main_road', 'school', 'transport'], min_duration_months: 12, available_from: today(6), verified: 'live_video', daysAgo: 3 },
  { by: 'claire', country_code: 'FR', currency: 'EUR', city: 'Paris', neighborhood: 'Belleville', at: [48.8719, 2.3842], street: '18 rue de Démonstration', public_landmark: 'Métro Belleville', title: 'Chambre en colocation à trois', description: 'Chambre meublée de 12 m² dans un appartement calme partagé avec deux colocataires. Internet et chauffage compris.', property_type: 'shared_flat', monthly_rent: 620, deposit: 620, charges: 60, bedrooms: 1, living_rooms: 1, bathrooms: 1, surface_m2: 12, furnished: true, water: 'shared', electricity: 'shared', road: 'paved', courtyard: 'none', nearby: ['transport', 'market', 'school'], min_duration_months: 3, available_from: today(2), daysAgo: 1 },
  { by: 'marc', country_code: 'CA', currency: 'CAD', city: 'Montréal', neighborhood: 'Rosemont', at: [45.5455, -73.5846], street: '4500 rue de Démonstration', public_landmark: 'Près du marché Jean-Talon', title: 'Trois et demi lumineux', description: 'Trois et demi au rez-de-chaussée, électroménagers inclus et accès à la cour. Quartier vivant, à dix minutes du métro.', property_type: 'apartment', monthly_rent: 1250, deposit: 0, charges: 90, bedrooms: 1, living_rooms: 1, bathrooms: 1, surface_m2: 58, water: 'shared', electricity: 'individual', road: 'paved', courtyard: 'shared', nearby: ['transport', 'market', 'hospital'], min_duration_months: 12, available_from: today(30), daysAgo: 6 },
]

async function main() {
  await clean()
  if (process.argv.includes('--clean')) return console.log('Données de démonstration supprimées.')
  const ids = new Map<string, string>()
  for (const [i, o] of OWNERS.entries()) {
    const { user } = must(await db.auth.admin.createUser({ email: `${o.key}${DOMAIN}`, email_confirm: true, user_metadata: { display_name: o.name } }))
    const id = user!.id
    ids.set(o.key, id)
    const [bg, , fg] = TONES[i % TONES.length]!
    const avatar = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" fill="${bg}"/><circle cx="160" cy="125" r="58" fill="${fg}"/><path d="M45 320c0-75 50-115 115-115s115 40 115 115z" fill="${fg}"/></svg>`)).webp().toBuffer()
    must(await db.storage.from('avatars').upload(`${id}/avatar.webp`, avatar, { contentType: 'image/webp' }))
    must(await db.from('profile_private').update({ contact_phone: o.phone, whatsapp_phone: o.phone, verified_phone: o.phone }).eq('user_id', id))
    must(await db.from('profiles').update({ avatar_path: `${id}/avatar.webp`, advertiser_type: o.type, bio: o.bio, kyc_verified: o.kyc }).eq('id', id))
  }
  let n = 0
  for (const { by, at, street, verified, daysAgo = 0, ...l } of LISTINGS) {
    const { id } = must(await db.from('listings').insert({ ...l, owner_id: ids.get(by)! }).select('id').single())
    must(await db.from('listing_private_details').insert({ listing_id: id, address_line: `${street} (adresse fictive)`, exact_lat: at[0], exact_lng: at[1] }))
    for (const [position, category] of (['exterior', 'living_room', 'bedroom', 'kitchen', 'bathroom', 'yard_access'] as const).entries()) {
      const svg = scene(category, n++)
      const full = await sharp(svg).resize(1600).webp({ quality: 80 }).toBuffer()
      const path = `${id}/${crypto.randomUUID()}.webp`
      must(await db.storage.from('listing-photos').upload(path, full, { contentType: 'image/webp', cacheControl: '31536000' }))
      must(await db.storage.from('listing-photos').upload(path.replace('.webp', '_sm.webp'), await sharp(full).resize(640).webp().toBuffer(), { contentType: 'image/webp', cacheControl: '31536000' }))
      must(await db.from('listing_photos').insert({ listing_id: id, path, category, position, width: 1600, height: 1200, phash: await perceptualHash(full) }))
    }
    must(await db.from('listings').update({ status: 'published', published_at: new Date().toISOString(), availability_confirmed_at: new Date(Date.now() - daysAgo * 864e5).toISOString(),
      ...(verified && { onsite_verified_at: new Date(Date.now() - 5 * 864e5).toISOString(), onsite_method: verified, has_continuous_video: verified === 'live_video' }) }).eq('id', id))
    console.log(`✓ ${l.city} · ${l.neighborhood} : ${l.title}`)
  }
}
main().catch((e) => { console.error(e); process.exit(1) })
