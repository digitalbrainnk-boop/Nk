import type { Metadata } from 'next'
import Link from 'next/link'
import { LocalTime } from '@/components/local-time'
import { getProfiles } from '@/lib/data'
import type { MessageKey } from '@/lib/i18n'
import { getI18n } from '@/lib/i18n/server'
import { formatMoney } from '@/lib/money'
import { requireAccount } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'
import { STATUS_STYLE, type Snapshot } from '@/lib/visit'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('visits.title') } }

export default async function VisitsPage() {
  const me = await requireAccount('/visits')
  const { t, locale } = await getI18n()
  const { data } = await (await getDb()).from('visit_requests').select('*').or(`tenant_id.eq.${me.id},owner_id.eq.${me.id}`).order('scheduled_at', { ascending: false }).limit(100)
  const visits = data ?? []
  const people = await getProfiles(visits.map((v) => (v.tenant_id === me.id ? v.owner_id : v.tenant_id)))
  const groups = [['visits.as_tenant', visits.filter((v) => v.tenant_id === me.id)], ['visits.as_owner', visits.filter((v) => v.owner_id === me.id)]] as const
  return (
    <div className="page-narrow">
      <h1 className="mb-5">{t('visits.title')}</h1>
      {!visits.length && <div className="card p-6 text-center"><h2>{t('visits.empty')}</h2><p className="text-soft mt-1 mb-4">{t('visits.empty_hint')}</p><Link href="/search" className="btn-leaf">{t('visits.find')}</Link></div>}
      {groups.filter(([, list]) => list.length).map(([title, list]) => (
        <section key={title} className="mb-8">
          <h2 className="mb-3">{t(title)}</h2>
          <ul className="space-y-3">
            {list.map((v) => {
              const s = v.price_snapshot as Snapshot
              const tenant = v.tenant_id === me.id
              const name = people.get(tenant ? v.owner_id : v.tenant_id)?.display_name || t('messages.deleted')
              const myTurn = v.status === 'pending' && !(tenant ? v.tenant_agreed : v.owner_agreed)
              return (
                <li key={v.id} className={`card relative p-4 ${myTurn ? 'border-sun-dark border-2' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base"><Link href={`/visits/${v.id}`} className="after:absolute after:inset-0">{s.title}</Link></h3>
                    <span className={`shrink-0 rounded-lg px-2.5 py-1 text-sm font-semibold ${STATUS_STYLE[v.status]}`}>{t(`visit_status.${v.status}` as MessageKey)}</span>
                  </div>
                  <p className="mt-1 font-medium"><LocalTime iso={v.scheduled_at} /></p>
                  <p className="text-soft text-sm">{t(tenant ? 'visit.with' : 'visit.visitor', { name })} · {s.neighborhood}, {s.city} · {formatMoney(s.monthly_rent, s.currency, locale)}</p>
                  {myTurn && <p className="mt-2 text-sm font-semibold">{t('visit.waiting_you', { name })}</p>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
