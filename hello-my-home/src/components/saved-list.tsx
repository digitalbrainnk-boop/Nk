'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useApp } from '@/lib/i18n/client'
import { readSaved, writeSaved, type SavedCard } from '@/lib/saved'

/** Recopie les favoris du compte sur le téléphone, pour les lire hors ligne. */
export function SyncSaved({ cards }: { cards: SavedCard[] }) {
  useEffect(() => {
    const ids = new Set(cards.map((c) => c.id))
    writeSaved([...cards, ...readSaved().filter((c) => !ids.has(c.id))])
  }, [cards])
  return null
}
export function LocalSaved({ except }: { except: string[] }) {
  const { t, loggedIn } = useApp()
  const [cards, setCards] = useState<SavedCard[] | null>(null)
  useEffect(() => {
    const sync = () => setCards(readSaved())
    sync()
    window.addEventListener('hmh-saved', sync)
    return () => window.removeEventListener('hmh-saved', sync)
  }, [])
  const list = cards?.filter((c) => !except.includes(c.id))
  if (!list) return null
  if (!list.length) return except.length ? null : <div className="card p-6 text-center"><h2>{t('saved.empty')}</h2><p className="text-soft mt-1 mb-4">{t('saved.empty_hint')}</p><Link href="/search" className="btn-leaf">{t('visits.find')}</Link></div>
  return (
    <section className="mt-6">
      <h2 className="text-lg">{t('saved.offline')}</h2>
      {!loggedIn && <p className="text-soft text-sm">{t('saved.login_hint')} <Link href="/login?next=/favorites" className="link">{t('nav.login')}</Link></p>}
      <ul className="card divide-line mt-3 divide-y">
        {list.map((c) => (
          <li key={c.id} className="flex items-center gap-3 p-3">
            {c.photo && <img src={c.photo} alt="" className="size-20 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1"><Link href={`/listings/${c.id}`} className="font-semibold">{c.title}</Link><p className="text-soft text-sm">{c.place}</p><p className="money text-sm font-semibold">{c.rent} {t('cost.per_month')}</p></div>
            <button className="link min-h-11 px-2 text-sm" onClick={() => writeSaved(readSaved().filter((x) => x.id !== c.id))}>{t('alerts.delete')}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
