import type { Metadata } from 'next'
import { getPlaceSuggestions, getRates, searchListings } from '@/lib/data'
import { flags } from '@/lib/flags'
import { getCurrency, getI18n } from '@/lib/i18n/server'
import { formatMoney } from '@/lib/money'
import { searchInput } from '@/lib/schemas'
import { ListingCard } from '@/components/listing-card'
import { Filters } from '@/components/filters'
import { Results } from '@/components/results'
import Link from 'next/link'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t('search.title') }
}
type Params = Promise<Record<string, string | string[] | undefined>>
export default async function SearchPage({ searchParams }: { searchParams: Params }) {
  const raw = await searchParams
  const s = searchInput.parse(raw)
  const [{ t, locale }, currency, rates, places] = await Promise.all([getI18n(), getCurrency(), getRates(), getPlaceSuggestions()])
  const { items, count, page, pages } = await searchListings(s, locale)
  const params = Object.fromEntries(Object.entries(raw).flatMap(([k, v]) => (typeof v === 'string' && v && k in searchInput.shape ? [[k, v]] : [])))
  const link = (n: number) => `/search?${new URLSearchParams({ ...params, page: String(n) })}`
  const alertLink = `/alerts?${new URLSearchParams(Object.fromEntries(['country', 'city', 'area', 'max', 'cur', 'type', 'bedrooms'].flatMap((k) => (params[k] ? [[k, params[k]]] : []))))}#new`
  const place = [s.area, s.city].filter(Boolean).join(', ') || (s.near ? t('search.near_on') : s.box ? t('search.box_on') : t('search.title'))
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">{place}</h1>
          <p className="text-soft" role="status">{t(count === 1 ? 'search.count_one' : 'search.count_other', { n: count })}</p>
          {s.arrival && <p className="text-soft text-sm">{t('search.arrival_hint')}</p>}
        </div>
        <Filters key={JSON.stringify(params)} params={params} places={places} />
      </div>
      <Results
        pins={items.flatMap((l) => (l.approx_lat != null && l.approx_lng != null ? [{ id: l.id, lat: l.approx_lat, lng: l.approx_lng, label: formatMoney(l.monthly_rent, l.currency, locale) }] : []))}
        params={params}
        cards={items.map((l) => ({ id: l.id, node: <ListingCard listing={l} {...{ t, locale, currency, rates }} arrival={!!s.arrival} sponsored={flags.sponsoredListings} /> }))}
        empty={<div className="card p-6 text-center"><h2>{t('search.none')}</h2><p className="text-soft mt-2 mb-4">{t('search.none_hint')}</p><Link href={alertLink} className="btn-leaf">{t('search.create_alert')}</Link></div>}
        footer={items.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {page > 1 && <Link className="btn-line btn-small" href={link(page - 1)}>{t('search.prev')}</Link>}
            {page < pages && <Link className="btn-line btn-small" href={link(page + 1)}>{t('search.next')}</Link>}
            <Link href={alertLink} className="link py-2">{t('search.create_alert')}</Link>
          </div>
        )}
      />
    </div>
  )
}
