import type { Metadata } from 'next'
import { ListingCard, savedCard } from '@/components/listing-card'
import { LocalSaved, SyncSaved } from '@/components/saved-list'
import { getListings, getRates, getSavedIds } from '@/lib/data'
import { getCurrency, getI18n } from '@/lib/i18n/server'
import { getAccount } from '@/lib/session'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('saved.title') } }
export default async function FavoritesPage() {
  const [{ t, locale }, currency, rates, account] = await Promise.all([getI18n(), getCurrency(), getRates(), getAccount()])
  const ids = account ? await getSavedIds() : []
  const items = (await getListings(ids)).filter((l) => l.status === 'published').sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
  return (
    <div className="page">
      <h1 className="mb-5">{t('saved.title')}</h1>
      {items.length < ids.length && <p className="text-soft mb-4">{t('saved.gone')}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((l) => <ListingCard key={l.id} listing={l} {...{ t, locale, currency, rates }} />)}</div>
      {account && <SyncSaved cards={items.map((l) => savedCard(l, locale))} />}
      <LocalSaved except={items.map((l) => l.id)} />
    </div>
  )
}
