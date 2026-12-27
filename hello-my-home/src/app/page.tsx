import { FileCheck2, Receipt, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { HomeSearch } from '@/components/home-search'
import { ListingCard } from '@/components/listing-card'
import { getPlaceSuggestions, getRates, searchListings } from '@/lib/data'
import { flags } from '@/lib/flags'
import { getCurrency, getI18n } from '@/lib/i18n/server'
import { searchInput } from '@/lib/schemas'

export default async function Home() {
  const [{ t, locale }, currency, rates, places] = await Promise.all([getI18n(), getCurrency(), getRates(), getPlaceSuggestions()])
  const { items } = await searchListings(searchInput.parse({}), locale)
  return (
    <>
      <section className="bg-leaf text-white">
        <div className="mx-auto grid max-w-5xl items-center gap-6 px-4 pt-7 pb-8 md:grid-cols-2 md:gap-12 md:py-16">
          <h1 className="text-[2rem] md:text-5xl">{t('home.title')}</h1>
          <HomeSearch places={places} />
        </div>
      </section>
      <section className="page">
        <div className="mb-4 flex items-baseline justify-between"><h2>{t('home.recent')}</h2><Link href="/search" className="link">{t('home.see_all')}</Link></div>
        {items.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.slice(0, 6).map((l) => <ListingCard key={l.id} listing={l} {...{ t, locale, currency, rates }} sponsored={flags.sponsoredListings} />)}</div>
          : <p className="text-soft">{t('home.empty')}</p>}
      </section>
      <section className="page">
        <h2 className="mb-5">{t('home.how')}</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {([[FileCheck2, 'home.p1_t', 'home.p1'], [Receipt, 'home.p2_t', 'home.p2'], [ShieldCheck, 'home.p3_t', 'home.p3']] as const).map(([Icon, title, body]) => (
            <div key={title} className="flex gap-4 md:block">
              <Icon className="text-leaf mt-1 shrink-0 md:mb-3" size={28} aria-hidden />
              <div><h3 className="text-lg">{t(title)}</h3><p className="text-soft mt-1">{t(body)}</p></div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
