import type { Locale } from '@/lib/i18n'
import { countryName, normalizePlace, PLACES } from '@/lib/places'

export type PlaceRow = { country_code: string; city: string; neighborhood: string }
/** Suggestions = lieux connus + lieux des annonces en ligne, sans doublon d'accent ou de casse. */
export function cityOptions(extra: PlaceRow[], locale: Locale, country?: string) {
  const seen = new Map<string, { city: string; country: string; label: string }>()
  const add = (code: string, city: string) => {
    if (country && code !== country) return
    const key = `${code}:${normalizePlace(city)}`
    if (!seen.has(key)) seen.set(key, { city, country: code, label: `${city}, ${countryName(code, locale)}` })
  }
  for (const [code, cities] of Object.entries(PLACES)) for (const city of Object.keys(cities)) add(code, city)
  for (const r of extra) add(r.country_code, r.city)
  return [...seen.values()]
}
export function areaOptions(extra: PlaceRow[], city: string, country?: string) {
  const want = normalizePlace(city)
  const seen = new Map<string, string>()
  if (!want) return []
  for (const [code, cities] of Object.entries(PLACES)) if (!country || code === country)
    for (const [name, info] of Object.entries(cities)) if (normalizePlace(name) === want) info.areas.forEach((a) => seen.set(normalizePlace(a), a))
  for (const r of extra) if (normalizePlace(r.city) === want && (!country || r.country_code === country) && !seen.has(normalizePlace(r.neighborhood))) seen.set(normalizePlace(r.neighborhood), r.neighborhood)
  return [...seen.values()]
}
