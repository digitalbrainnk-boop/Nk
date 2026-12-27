import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertForm, DeleteAlert, ReadAll } from '@/components/alerts'
import { getPlaceSuggestions } from '@/lib/data'
import { daysAgo, type MessageKey } from '@/lib/i18n'
import { getI18n } from '@/lib/i18n/server'
import { formatMoney } from '@/lib/money'
import { countryName } from '@/lib/places'
import { requireAccount } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('alerts.title') } }
export default async function AlertsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const preset = Object.fromEntries(Object.entries(await searchParams).filter((e): e is [string, string] => typeof e[1] === 'string'))
  const query = new URLSearchParams(preset).toString()
  const me = await requireAccount(`/alerts${query && `?${query}`}`)
  const db = await getDb()
  const [{ t, locale }, places, { data: alerts }, { data: notes }] = await Promise.all([
    getI18n(), getPlaceSuggestions(), db.from('search_alerts').select('*').order('created_at', { ascending: false }), db.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
  ])
  const link = (n: { kind: string; visit_id: string | null; listing_id: string | null }) =>
    n.visit_id ? `/visits/${n.visit_id}` : n.kind === 'alert_match' ? `/listings/${n.listing_id}` : '/profile'
  return (
    <div className="page-narrow space-y-8">
      <h1>{t('alerts.title')}</h1>
      <section>
        <div className="flex items-center justify-between"><h2>{t('alerts.notifications')}</h2>{me.unread_notifications > 0 && <ReadAll />}</div>
        {notes?.length ? (
          <ul className="card divide-line mt-2 divide-y">
            {notes.map((n) => (
              <li key={n.id} className={`relative flex items-baseline justify-between gap-3 p-4 ${n.read_at ? '' : 'bg-leaf-pale/60'}`}>
                <div><Link href={link(n)} className={`after:absolute after:inset-0 ${n.read_at ? '' : 'font-semibold'}`}>{t(`notif.${n.kind}` as MessageKey)}</Link>{n.title && <p className="text-soft text-sm">{n.title}</p>}</div>
                <span className="text-soft shrink-0 text-sm">{daysAgo(n.created_at, locale)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-soft mt-2">{t('alerts.no_notifications')}</p>}
      </section>
      <section>
        <h2 className="mb-2">{t('alerts.mine')}</h2>
        {alerts?.length ? (
          <ul className="card divide-line divide-y">
            {alerts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 p-4">
                <div><p className="font-semibold">{a.neighborhood || t('alerts.any_area')}, {a.city}</p>
                  <p className="text-soft text-sm">{[countryName(a.country_code, locale), a.property_type && t(`type.${a.property_type}`), a.max_rent && t('alerts.max', { amount: formatMoney(a.max_rent, a.currency, locale) }), a.min_bedrooms > 0 && t('listing.bedrooms', { n: `${a.min_bedrooms}+` })].filter(Boolean).join(' · ')}</p></div>
                <DeleteAlert id={a.id} />
              </li>
            ))}
          </ul>
        ) : <p className="text-soft">{t('alerts.none')}</p>}
      </section>
      <AlertForm places={places} preset={preset} />
    </div>
  )
}
