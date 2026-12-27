'use client'
import { List, Map as MapIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState, type ReactNode } from 'react'
import { useApp } from '@/lib/i18n/client'
import { MapView, type Pin } from './map'

/** Liste et carte synchronisées : survoler une carte allume son prix, toucher un prix amène à sa fiche. */
export function Results({ pins, cards, params, empty, footer }: { pins: Pin[]; cards: { id: string; node: ReactNode }[]; params: Record<string, string>; empty: ReactNode; footer: ReactNode }) {
  const { t } = useApp()
  const router = useRouter()
  const [view, setView] = useState<'list' | 'map'>('list')
  const [active, setActive] = useState<string | null>(null)
  const [box, setBox] = useState<string | null>(null)
  const refs = useRef(new Map<string, HTMLLIElement>())
  const selected = cards.find((c) => c.id === active)
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
      <div className={view === 'map' ? 'max-lg:hidden' : ''}>
        {cards.length ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {cards.map((c) => (
              <li key={c.id} ref={(el) => { if (el) refs.current.set(c.id, el); else refs.current.delete(c.id) }} onMouseEnter={() => setActive(c.id)} onFocus={() => setActive(c.id)}
                className={`scroll-mt-24 rounded-2xl ${c.id === active ? 'lg:ring-leaf lg:ring-2' : ''}`}>{c.node}</li>
            ))}
          </ul>
        ) : empty}
        {footer}
      </div>
      <div className={`relative ${view === 'list' ? 'max-lg:hidden' : ''}`}>
        <div className="sticky top-20">
          <MapView label={t('search.map')} pins={pins} active={active} onMove={setBox} className="border-line h-[68dvh] rounded-2xl border lg:h-[calc(100dvh-7rem)]"
            onSelect={(id) => { setActive(id); refs.current.get(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }} />
          {box && (
            <button type="button" className="btn-leaf btn-small absolute top-3 left-1/2 -translate-x-1/2 shadow-lg"
              onClick={() => { const { page: _p, near: _n, city: _c, area: _a, country: _k, ...rest } = params; setBox(null); router.push(`/search?${new URLSearchParams({ ...rest, box })}`) }}>{t('search.this_area')}</button>
          )}
          {view === 'map' && selected && <div className="mt-3 lg:hidden">{selected.node}</div>}
        </div>
      </div>
      <button type="button" onClick={() => setView(view === 'list' ? 'map' : 'list')} className="btn bg-ink fixed bottom-24 left-1/2 z-10 -translate-x-1/2 text-white shadow-xl md:bottom-6 lg:hidden">
        {view === 'list' ? <><MapIcon size={20} aria-hidden /> {t('search.map')}</> : <><List size={20} aria-hidden /> {t('search.list')}</>}
      </button>
    </div>
  )
}
