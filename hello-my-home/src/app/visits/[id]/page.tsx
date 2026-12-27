import { Lock, MessageCircle, SquareCheck } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Avatar } from '@/components/avatar'
import { BudgetCalculator } from '@/components/budget-calculator'
import { LocalTime } from '@/components/local-time'
import { ReportButton } from '@/components/report-button'
import { ScamBanner } from '@/components/scam-banner'
import { TrustBadge, trustOf } from '@/components/trust'
import { PrintButton, RevealContact, ReviewForm, VisitActions } from '@/components/visit-actions'
import { getProfiles } from '@/lib/data'
import { formatDate, type MessageKey } from '@/lib/i18n'
import { getI18n } from '@/lib/i18n/server'
import { uuid } from '@/lib/schemas'
import { requireAccount } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'
import type { Profile } from '@/lib/types'
import { STATUS_STYLE, type Snapshot } from '@/lib/visit'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('visit.title') } }

export default async function VisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const me = await requireAccount(`/visits/${id}`)
  const db = await getDb()
  const { data: v } = await db.from('visit_requests').select('*').eq('id', id).maybeSingle()
  if (!v || ![v.tenant_id, v.owner_id].includes(me.id)) notFound()
  const [{ t, locale }, people, { data: listing }, { data: review }] = await Promise.all([
    getI18n(), getProfiles([v.owner_id, v.tenant_id]), db.from('listings').select('status, onsite_verified_at').eq('id', v.listing_id).maybeSingle(),
    db.from('reviews').select('id').eq('visit_id', id).maybeSingle(),
  ])
  const tenant = v.tenant_id === me.id
  const other: Profile | undefined = people.get(tenant ? v.owner_id : v.tenant_id)
  const name = other?.display_name || t('messages.deleted')
  const s = v.price_snapshot as Snapshot
  const past = new Date(v.scheduled_at) < new Date()
  const myTurn = !(tenant ? v.tenant_agreed : v.owner_agreed)
  const open = v.status === 'confirmed' || v.status === 'completed'
  return (
    <div className="page-narrow space-y-5">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl">{t('visit.title')}</h1>
        <span className={`shrink-0 rounded-lg px-3 py-1.5 font-semibold ${STATUS_STYLE[v.status]}`}>{t(`visit_status.${v.status}` as MessageKey)}</span>
      </div>
      {listing?.status === 'suspended_review' && <p role="alert" className="bg-alarm-pale text-alarm rounded-2xl p-4 font-semibold">{t('err.LISTING_UNAVAILABLE')}</p>}

      <section className="card p-4">
        <p className="font-display text-xl font-bold"><LocalTime iso={v.scheduled_at} long /></p>
        <p className="mt-1"><Link href={`/listings/${v.listing_id}`} className="link">{s.title}</Link></p>
        <p className="text-soft">{s.neighborhood}, {s.city}</p>
        <div className="border-line mt-4 flex items-center gap-3 border-t pt-4">
          <Avatar path={other?.avatar_path ?? null} name={name} size={56} />
          <div><p className="font-semibold">{name}</p>{other && <p className="text-soft text-sm">{tenant && other.advertiser_type && `${t(`advertiser.${other.advertiser_type}`)} `}<TrustBadge t={t} level={trustOf(other, tenant ? (listing ?? undefined) : undefined)} /></p>}</div>
          <Link href={`/messages/${v.listing_id}/${v.tenant_id}`} aria-label={t('listing.message')} className="btn-line btn-small ml-auto"><MessageCircle size={20} aria-hidden /></Link>
        </div>
        {v.note && <p className="bg-paper mt-4 rounded-xl p-3">{v.note}</p>}
      </section>

      {v.status === 'pending' && <p className="font-medium">{t(myTurn ? 'visit.waiting_you' : 'visit.waiting_other', { name })}</p>}
      <VisitActions visit={id} status={v.status} myTurn={myTurn} past={past} />
      {tenant && v.status !== 'cancelled' && <ScamBanner t={t} text={t('visit.reminder')} />}

      {v.status !== 'cancelled' && (
        <section className="card p-4">
          <h2 className="mb-3">{t('visit.contact')}</h2>
          {open ? <RevealContact visit={id} /> : <p className="text-soft flex gap-2"><Lock size={20} className="shrink-0" aria-hidden /> {t('visit.contact_locked')}</p>}
        </section>
      )}
      {tenant && v.status === 'completed' && (review ? <p role="status" className="text-leaf font-semibold">{t('review.done')}</p> : <ReviewForm visit={id} />)}

      <section>
        <h2 className="mb-1">{t('visit.frozen', { date: formatDate(v.created_at, locale) })}</h2>
        <p className="text-soft mb-3">{t('visit.frozen_hint')}</p>
        <BudgetCalculator costs={s} currency={s.currency} convertible={false} />
      </section>
      {tenant && v.status !== 'cancelled' && (
        <section><h2 className="mb-2">{t('visit.checklist')}</h2><ul className="space-y-2">{(['visit.c1', 'visit.c2', 'visit.c3', 'visit.c4'] as const).map((k) => <li key={k} className="flex gap-2"><SquareCheck size={20} className="text-leaf mt-0.5 shrink-0" aria-hidden /> {t(k)}</li>)}</ul></section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3"><PrintButton />{tenant && <div className="no-print"><ReportButton listing={v.listing_id} visit={id} /></div>}</div>
    </div>
  )
}
