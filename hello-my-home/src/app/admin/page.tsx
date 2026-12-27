import { TriangleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { ModerationButtons } from '@/components/admin-actions'
import { Avatar } from '@/components/avatar'
import { TrustBadge, trustOf } from '@/components/trust'
import { getListings, getProfiles } from '@/lib/data'
import { formatDate, type MessageKey } from '@/lib/i18n'
import { getI18n } from '@/lib/i18n/server'
import { formatMoney } from '@/lib/money'
import { requireStaff } from '@/lib/session'
import { photoUrl } from '@/lib/storage'
import { getDb } from '@/lib/supabase/server'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('admin.title'), robots: { index: false } } }
const TABS = ['listings', 'kyc', 'reports', 'audit'] as const

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireStaff()
  const wanted = (await searchParams).tab
  const tab = TABS.find((x) => x === wanted) ?? 'listings'
  const [{ t }, db] = await Promise.all([getI18n(), getDb()])
  const n = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0
  const counts: Record<string, number> = Object.fromEntries(await Promise.all([
    n(db.from('listings').select('id', { count: 'exact', head: true }).in('status', ['pending_review', 'suspended_review'])).then((c) => ['listings', c]),
    n(db.from('kyc_verifications').select('id', { count: 'exact', head: true }).eq('status', 'pending')).then((c) => ['kyc', c]),
    n(db.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open')).then((c) => ['reports', c]),
  ]))
  return (
    <div className="page max-w-3xl">
      <h1 className="mb-4">{t('admin.title')}</h1>
      <nav className="mb-6 flex gap-2 overflow-x-auto pb-1" aria-label={t('admin.title')}>
        {TABS.map((x) => <Link key={x} href={`/admin?tab=${x}`} aria-current={x === tab ? 'page' : undefined} className="btn-line btn-small aria-[current]:bg-leaf shrink-0 aria-[current]:text-white">{t(`admin.${x}`)}{counts[x] ? ` (${counts[x]})` : ''}</Link>)}
      </nav>
      {tab === 'listings' && <ListingQueue />}
      {tab === 'kyc' && <KycQueue />}
      {tab === 'reports' && <ReportQueue />}
      {tab === 'audit' && <Audit />}
    </div>
  )
}
const Empty = async () => <p className="text-soft">{(await getI18n()).t('admin.empty')}</p>

async function ListingQueue() {
  const [{ t, locale }, db] = await Promise.all([getI18n(), getDb()])
  const { data: ids } = await db.from('listings').select('id').in('status', ['pending_review', 'suspended_review']).order('updated_at').limit(20)
  const items = await getListings((ids ?? []).map((x) => x.id))
  if (!items.length) return <Empty />
  const [{ data: secrets }, risks] = await Promise.all([
    db.from('listing_private_details').select('*').in('listing_id', items.map((l) => l.id)),
    Promise.all(items.map(async (l) => (await db.rpc('listing_risk_signals', { p_listing: l.id })).data ?? [])),
  ])
  return (
    <ul className="space-y-5">
      {items.map((l, i) => {
        const s = secrets?.find((x) => x.listing_id === l.id)
        return (
          <li key={l.id} className="card p-4">
            <div className="flex justify-between gap-3"><h2 className="text-lg"><Link href={`/listings/${l.id}`} target="_blank">{l.title}</Link></h2><span className={`chip shrink-0 self-start font-semibold ${l.status === 'suspended_review' ? 'bg-alarm-pale text-alarm' : ''}`}>{t(`status.${l.status}`)}</span></div>
            <p className="money">{formatMoney(l.monthly_rent, l.currency, locale)} · {t('cost.total')} {formatMoney(l.total_move_in ?? 0, l.currency, locale)} · {l.neighborhood}, {l.city}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2">{l.owner.display_name} <TrustBadge t={t} level={trustOf(l.owner, l)} /></p>
            {risks[i]!.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{risks[i]!.map((r) => <li key={r} className="chip bg-sun-pale font-medium"><TriangleAlert size={16} aria-hidden /> {t(`risk.${r}` as MessageKey)}</li>)}</ul>}
            <div className="mt-3 flex gap-2 overflow-x-auto">{l.photos.map((p) => <a key={p.id} href={photoUrl(p.path)} target="_blank" rel="noopener noreferrer" className="shrink-0"><img src={photoUrl(p.path, true)} alt={t(`photo.${p.category}`)} loading="lazy" className="h-28 w-36 rounded-xl object-cover" /><span className="text-soft text-xs">{t(`photo.${p.category}`)}{p.captured_live && ` · ${t('publish.live')}`}</span></a>)}</div>
            <p className="mt-3 max-w-prose whitespace-pre-line">{l.description}</p>
            {s && <p className="text-soft mt-2 text-sm">{t('admin.private')} : {[s.address_line, s.door, s.exact_landmark].filter(Boolean).join(', ')} · <a className="link" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${s.exact_lat}&mlon=${s.exact_lng}#map=17/${s.exact_lat}/${s.exact_lng}`}>{t('search.map')}</a></p>}
            <ModerationButtons files={s?.video_path ? [{ type: 'video', id: l.id, label: 'admin.open_video' }] : []} items={[
              { kind: 'listing_ok', id: l.id, label: 'admin.approve', tone: 'leaf' }, { kind: 'listing_no', id: l.id, label: 'admin.reject', reason: true },
              ...(s?.video_path ? [{ kind: 'video' as const, id: l.id, label: 'admin.video_ok' as const }] : []), { kind: 'onsite', id: l.id, label: 'admin.onsite', ask: true },
              ...(l.owner.phone_verified ? [] : [{ kind: 'phone' as const, id: l.owner_id, label: 'admin.phone_ok' as const, ask: true }]), { kind: 'suspend', id: l.owner_id, label: 'admin.suspend', tone: 'alarm', ask: true },
            ]} />
          </li>
        )
      })}
    </ul>
  )
}
async function KycQueue() {
  const [{ t, locale }, db] = await Promise.all([getI18n(), getDb()])
  const { data } = await db.from('kyc_verifications').select('id, user_id, document_type, created_at').eq('status', 'pending').order('created_at').limit(30)
  if (!data?.length) return <Empty />
  const people = await getProfiles(data.map((k) => k.user_id))
  return (
    <ul className="space-y-4">
      {data.map((k) => {
        const p = people.get(k.user_id)
        return (
          <li key={k.id} className="card p-4">
            <div className="flex items-center gap-3"><Avatar path={p?.avatar_path ?? null} name={p?.display_name ?? ''} size={56} /><div><h2 className="text-lg">{p?.display_name}</h2><p className="text-soft text-sm">{t(`doc.${k.document_type}`)} · {formatDate(k.created_at, locale)}</p></div></div>
            <ModerationButtons files={[{ type: 'kyc', id: k.id, label: 'admin.open_doc' }, { type: 'proof', id: k.id, label: 'admin.open_proof' }]}
              items={[{ kind: 'kyc_ok', id: k.id, label: 'admin.approve', tone: 'leaf', ask: true }, { kind: 'kyc_no', id: k.id, label: 'admin.reject', reason: true }]} />
          </li>
        )
      })}
    </ul>
  )
}
async function ReportQueue() {
  const [{ t, locale }, db] = await Promise.all([getI18n(), getDb()])
  const { data } = await db.from('reports').select('id, reason, details, is_serious, created_at, reported_user_id, listing_id, listings(title, status)').eq('status', 'open').order('is_serious', { ascending: false }).order('created_at').limit(50)
  if (!data?.length) return <Empty />
  return (
    <ul className="space-y-4">
      {data.map((r) => (
        <li key={r.id} className="card p-4">
          <h2 className={`text-lg ${r.is_serious ? 'text-alarm' : ''}`}>{t(`reason.${r.reason}`)}</h2>
          <p>{r.listing_id ? <Link className="link" href={`/listings/${r.listing_id}`} target="_blank">{r.listings?.title}</Link> : t('admin.deleted_listing')} {r.listings && <span className="chip">{t(`status.${r.listings.status}`)}</span>}</p>
          {r.details && <p className="bg-paper mt-2 rounded-xl p-3 whitespace-pre-line">{r.details}</p>}
          <p className="text-soft mt-1 text-sm">{t('admin.reported_by', { date: formatDate(r.created_at, locale) })}</p>
          <ModerationButtons items={[{ kind: 'report_ok', id: r.id, label: 'admin.uphold', tone: 'alarm', ask: true }, { kind: 'report_no', id: r.id, label: 'admin.dismiss' },
            ...(r.reported_user_id ? [{ kind: 'suspend' as const, id: r.reported_user_id, label: 'admin.suspend' as const, tone: 'alarm' as const, ask: true }] : [])]} />
        </li>
      ))}
    </ul>
  )
}
async function Audit() {
  const [{ t, locale }, db] = await Promise.all([getI18n(), getDb()])
  const { data } = await db.from('audit_logs').select('*').order('id', { ascending: false }).limit(100)
  if (!data?.length) return <Empty />
  const people = await getProfiles(data.flatMap((a) => (a.actor_id ? [a.actor_id] : [])))
  return (
    <ul className="card divide-line divide-y text-sm">
      {data.map((a) => (
        <li key={a.id} className="p-3"><p><strong>{a.action}</strong> · {a.actor_id ? (people.get(a.actor_id)?.display_name || a.actor_id.slice(0, 8)) : t('admin.actor_system')} · {formatDate(a.created_at, locale, { dateStyle: 'short', timeStyle: 'medium' })} UTC</p>
          <p className="text-soft [overflow-wrap:anywhere]">{a.entity_type} {a.entity_id?.slice(0, 8)} {JSON.stringify(a.metadata)}</p></li>
      ))}
    </ul>
  )
}
