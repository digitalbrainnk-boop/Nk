import 'server-only'
import { getAdminDb } from './supabase/admin'
import { getDb } from './supabase/server'
import { boxAround, distanceKm } from './geo'
import type { Locale } from './i18n'
import { convert, CURRENCIES, type Rates } from './money'
import { normalizePlace, parseCity } from './places'
import type { Search } from './schemas'
import { flags } from './flags'
import type { ListingWithOwner } from './types'

const PROFILE = 'id, display_name, avatar_path, advertiser_type, bio, phone_verified, kyc_verified, trust_level, response_rate, rating_avg, rating_count, created_at'
const PHOTO = 'id, path, category, position, width, height, captured_live, created_at'
export const PROFILE_COLUMNS = PROFILE
const LISTING = `*, photos:listing_photos(${PHOTO}), owner:profiles!listings_owner_id_fkey(${PROFILE})` as const
const LISTING_VERIFIED = `*, photos:listing_photos(${PHOTO}), owner:profiles!listings_owner_id_fkey!inner(${PROFILE})` as const

let ratesCache: { at: number; rates: Rates } | null = null
export async function getRates(): Promise<Rates> {
  if (ratesCache && Date.now() - ratesCache.at < 3600_000) return ratesCache.rates
  const { data } = await getAdminDb().from('exchange_rates').select('currency, per_eur')
  const rates = Object.fromEntries((data ?? []).map((r) => [r.currency, Number(r.per_eur)]))
  if (data?.length) ratesCache = { at: Date.now(), rates }
  return rates
}

export const PAGE_SIZE = 24
export async function searchListings(s: Search, locale: Locale) {
  const db = await getDb()
  const rates = await getRates()
  let q = db.from('listings').select(s.verified ? LISTING_VERIFIED : LISTING, { count: 'exact' }).eq('status', 'published')

  if (s.city) {
    const { city, country } = parseCity(s.city, locale)
    // normalizePlace retire toute ponctuation : aucun caractère spécial de filtre ne passe.
    q = q.ilike('city_key', `%${normalizePlace(city)}%`)
    if (country && !s.country) q = q.eq('country_code', country)
  }
  if (s.country) q = q.eq('country_code', s.country)
  if (s.area) q = q.ilike('neighborhood_key', `%${normalizePlace(s.area)}%`)
  if (s.landmark) q = q.ilike('public_landmark', `%${s.landmark.replace(/[%_\\]/g, ' ')}%`)
  // Un budget en EUR doit aussi trouver les loyers en FCFA : on convertit la limite dans chaque devise.
  const under = (column: string, max: number) =>
    CURRENCIES.flatMap((c) => {
      const limit = convert(max, s.cur ?? 'XOF', c, rates)
      return limit == null ? [] : [`and(currency.eq.${c},${column}.lte.${limit.toFixed(2)})`]
    }).join(',')
  if (s.max) q = q.or(under('monthly_rent', s.max))
  if (s.deposit != null) q = q.or(under('deposit', s.deposit))
  if (s.type) q = q.eq('property_type', s.type)
  if (s.bedrooms) q = q.gte('bedrooms', s.bedrooms)
  if (s.living) q = q.gte('living_rooms', s.living)
  if (s.baths) q = q.gte('bathrooms', s.baths)
  if (s.furnished) q = q.eq('furnished', true)
  if (s.water) q = q.eq('water', 'individual')
  if (s.power) q = q.eq('electricity', 'individual')
  if (s.verified) q = q.eq('owner.kyc_verified', true)
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
  if (s.now) q = q.lte('available_from', day(0))
  else if (s.arrival) q = q.lte('available_from', day(7))

  const near = s.near && { lat: s.near[0]!, lng: s.near[1]! }
  const box = near ? boxAround(near, 10) : s.box && { south: s.box[0]!, west: s.box[1]!, north: s.box[2]!, east: s.box[3]! }
  if (box) q = q.gte('approx_lat', box.south).lte('approx_lat', box.north).gte('approx_lng', box.west).lte('approx_lng', box.east)

  if (flags.sponsoredListings) q = q.order('is_sponsored', { ascending: false })
  q = q.order('availability_confirmed_at', { ascending: false }).order('id')
  const page = s.page ?? 1
  // « Autour de moi » : on trie par distance, donc sur l'ensemble du cadre et sans pagination.
  const { data, count, error } = await (near ? q.limit(100) : q.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1))
  if (error && error.code !== 'PGRST103') throw new Error(`Recherche : ${error.message}`)
  let items = ((data ?? []) as unknown as ListingWithOwner[]).map(sortPhotos)
  if (near) {
    const d = (l: ListingWithOwner) => distanceKm(near, { lat: l.approx_lat ?? 0, lng: l.approx_lng ?? 0 })
    items = items.sort((a, b) => d(a) - d(b))
  }
  return { items, count: near ? items.length : (count ?? 0), page, pages: near ? 1 : Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)) }
}

const sortPhotos = (l: ListingWithOwner): ListingWithOwner => ({ ...l, photos: [...l.photos].sort((a, b) => a.position - b.position) })

/** Renvoie aussi les annonces non publiées que la RLS laisse voir (les siennes, ou celles d'une visite). */
export async function getListing(id: string) {
  const { data } = await (await getDb()).from('listings').select(LISTING).eq('id', id).maybeSingle()
  return data ? sortPhotos(data as unknown as ListingWithOwner) : null
}
export async function getListings(ids: string[]) {
  if (!ids.length) return []
  const { data } = await (await getDb()).from('listings').select(LISTING).in('id', ids)
  return ((data ?? []) as unknown as ListingWithOwner[]).map(sortPhotos)
}
export async function getSavedIds() {
  const { data } = await (await getDb()).from('saved_listings').select('listing_id').order('created_at', { ascending: false }).limit(200)
  return (data ?? []).map((r) => r.listing_id)
}
export async function getProfiles(ids: string[]) {
  if (!ids.length) return new Map()
  const { data } = await (await getDb()).from('profiles').select(PROFILE).in('id', [...new Set(ids)])
  return new Map((data ?? []).map((p) => [p.id, p]))
}
/** Lieux des annonces publiées, pour compléter les suggestions de PLACES. */
export async function getPlaceSuggestions() {
  const { data } = await (await getDb()).rpc('place_suggestions')
  return data ?? []
}
