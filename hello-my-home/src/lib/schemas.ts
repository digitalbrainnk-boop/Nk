import { z } from 'zod'
import { isCountry } from './places'
import { CURRENCIES, VISIT_FEE_MAX_PERCENT } from './money'

// Mêmes schémas côté navigateur (retour immédiat) et côté serveur (seul contrôle qui compte).
export const PROPERTY_TYPES = ['house', 'apartment', 'studio', 'room', 'furnished_residence', 'shared_flat'] as const
export const UTILITIES = ['individual', 'shared', 'none'] as const
export const ROADS = ['paved', 'dirt'] as const
export const COURTYARDS = ['private', 'shared', 'none'] as const
export const NEARBY = ['main_road', 'school', 'market', 'hospital', 'transport'] as const
export const PHOTO_CATEGORIES = ['exterior', 'living_room', 'bedroom', 'kitchen', 'bathroom', 'yard_access', 'meters', 'other'] as const
export const ADVERTISERS = ['owner', 'agency', 'agent'] as const
export const REPORT_REASONS = ['money_before_visit', 'wrong_price', 'does_not_exist', 'stolen_photos', 'fake_identity', 'already_rented', 'other'] as const
export const KYC_DOCUMENTS = ['national_id', 'passport', 'residence_permit', 'driving_license'] as const

// Retire les caractères de contrôle et les marques d'inversion de texte (faux numéros, faux liens).
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()
const text = (min: number, max: number) => z.string().transform(clean).pipe(z.string().min(min).max(max))
const optionalText = (max: number) => z.string().nullish().transform((v) => (v ? clean(v) || null : null)).pipe(z.string().max(max).nullable())
const amount = z.coerce.number().min(0).max(1e10).transform((n) => Math.round(n * 100) / 100)
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max)
export const uuid = z.uuid()
export const phone = z.string().transform((s) => s.replace(/[\s().-]/g, '').replace(/^00/, '+')).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/))
const optionalPhone = z.preprocess((v) => (v === '' || v == null ? null : v), phone.nullable())
const country = z.string().refine(isCountry)
const currency = z.enum(CURRENCIES)
const isoDate = z.iso.date()

export const placeStep = z.object({
  country_code: country, city: text(2, 80), neighborhood: text(2, 80), public_landmark: optionalText(120),
  address_line: text(3, 300), door: optionalText(80), exact_landmark: optionalText(300),
  exact_lat: z.number().min(-90).max(90), exact_lng: z.number().min(-180).max(180),
})
const detailsShape = z.object({
  title: text(8, 120), description: text(20, 4000), property_type: z.enum(PROPERTY_TYPES), currency,
  monthly_rent: amount.pipe(z.number().positive()), deposit: amount, advance: amount, charges: amount, agency_fee: amount, visit_fee: amount,
  min_duration_months: int(1, 120), bedrooms: int(0, 50), living_rooms: int(0, 20), bathrooms: int(0, 50),
  surface_m2: z.preprocess((v) => (v === '' || v == null ? null : v), int(1, 100000).nullable()),
  furnished: z.boolean(), water: z.enum(UTILITIES), electricity: z.enum(UTILITIES), road: z.enum(ROADS), courtyard: z.enum(COURTYARDS),
  nearby: z.array(z.enum(NEARBY)).max(NEARBY.length), house_rules: optionalText(1000), available_from: isoDate,
})
const feeCap = (d: { visit_fee: number; monthly_rent: number }) => d.visit_fee <= (d.monthly_rent * VISIT_FEE_MAX_PERCENT) / 100
export const detailsStep = detailsShape.refine(feeCap, { path: ['visit_fee'] })
export const listingInput = detailsShape.extend(placeStep.shape).refine(feeCap, { path: ['visit_fee'] })
export type ListingInput = z.input<typeof listingInput>

export const identityInput = z.object({
  display_name: text(2, 80), advertiser_type: z.enum(ADVERTISERS).nullable(), bio: optionalText(500),
  contact_phone: optionalPhone, whatsapp_phone: optionalPhone,
})

export const emailInput = z.object({ email: z.email().max(254).transform((s) => s.toLowerCase()), name: optionalText(80) })
export const otpCode = z.string().transform((s) => s.replace(/\s/g, '')).pipe(z.string().regex(/^\d{6}$/))
export const visitInput = z.object({ listing: uuid, at: z.iso.datetime(), note: optionalText(500) })
export const visitUpdate = z.object({ visit: uuid, action: z.enum(['confirm', 'propose', 'cancel', 'complete']), at: z.iso.datetime().optional() })
export const messageInput = z.object({ listing: uuid, tenant: uuid, body: text(1, 2000) })
export const reviewInput = z.object({ visit: uuid, rating: int(1, 5), comment: optionalText(1000) })
export const reportInput = z.object({ listing: uuid, visit: uuid.nullish(), reason: z.enum(REPORT_REASONS), details: optionalText(1000) })
export const alertInput = z.object({
  country_code: country, city: text(2, 80), neighborhood: optionalText(80),
  property_type: z.preprocess((v) => v || null, z.enum(PROPERTY_TYPES).nullable()),
  max_rent: z.preprocess((v) => v || null, amount.nullable()), currency, min_bedrooms: int(0, 50),
})

// Recherche : un paramètre d'URL invalide est ignoré, jamais une erreur pour le visiteur.
const opt = <T extends z.ZodType>(s: T) => z.preprocess((v) => (Array.isArray(v) ? v[0] : v) || undefined, s.optional()).catch(undefined)
const flag = opt(z.literal('1'))
const coords = (n: number) => opt(z.string().regex(new RegExp(`^-?\\d{1,3}(\\.\\d+)?(,-?\\d{1,3}(\\.\\d+)?){${n - 1}}$`)).transform((s) => s.split(',').map(Number)))
export const searchInput = z.object({
  country: opt(country), city: opt(text(1, 120)), area: opt(text(1, 80)), landmark: opt(text(1, 80)),
  max: opt(amount), cur: opt(currency), type: opt(z.enum(PROPERTY_TYPES)), bedrooms: opt(int(1, 50)), living: opt(int(1, 20)), baths: opt(int(1, 50)),
  deposit: opt(amount), furnished: flag, water: flag, power: flag, now: flag, verified: flag, arrival: flag,
  near: coords(2), box: coords(4), page: opt(int(1, 200)),
})
export type Search = z.output<typeof searchInput>
