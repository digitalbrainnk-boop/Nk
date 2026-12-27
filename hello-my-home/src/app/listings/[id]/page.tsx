import { Droplets, Fence, MessageCircle, Route, Share2, Ticket, Video, Zap } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Avatar } from '@/components/avatar'
import { BudgetCalculator } from '@/components/budget-calculator'
import { Gallery } from '@/components/gallery'
import { savedCard } from '@/components/listing-card'
import { MapView } from '@/components/map'
import { ReportButton } from '@/components/report-button'
import { SaveButton } from '@/components/save-button'
import { ScamBanner } from '@/components/scam-banner'
import { TrustBadge, trustOf } from '@/components/trust'
import { VisitButton } from '@/components/visit-button'
import { getListing } from '@/lib/data'
import { env } from '@/lib/env'
import { daysAgo, formatDate, type MessageKey } from '@/lib/i18n'
import { getI18n } from '@/lib/i18n/server'
import { formatMoney } from '@/lib/money'
import { uuid } from '@/lib/schemas'
import { getAccount } from '@/lib/session'
import { photoUrl } from '@/lib/storage'
import { getDb } from '@/lib/supabase/server'
import { cache } from 'react'

const load = cache(async (id: string) => (uuid.safeParse(id).success ? getListing(id) : null))
type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await load((await params).id)
  if (!l) return {}
  const { locale, t } = await getI18n()
  const description = `${formatMoney(l.monthly_rent, l.currency, locale)} ${t('cost.per_month')} · ${l.neighborhood}, ${l.city}`
  return { title: l.title, description, robots: l.status === 'published' ? undefined : { index: false },
    openGraph: { title: l.title, description, images: l.photos[0] ? [photoUrl(l.photos[0].path, true)] : [] } }
}

export default async function ListingPage({ params }: Props) {
  const l = await load((await params).id)
  if (!l) notFound()
  const [{ t, locale }, account, db] = await Promise.all([getI18n(), getAccount(), getDb()])
  const { data: reviews } = await db.from('reviews').select('id, rating, comment, created_at').eq('reviewee_id', l.owner_id).order('created_at', { ascending: false }).limit(5)
  const mine = account?.id === l.owner_id
  const level = trustOf(l.owner, l)
  const money = (n: number) => formatMoney(n, l.currency, locale)
  const stale = Date.now() - new Date(l.availability_confirmed_at).getTime() > 14 * 864e5
  const free = new Date(l.available_from) <= new Date()
  const place = `${l.neighborhood}, ${l.city}`
  const share = `${t('listing.share_text', { title: l.title, place, rent: money(l.monthly_rent) })} ${env.siteUrl}/listings/${l.id}`
  const facts = [
    [Droplets, 'listing.water', t(`utility.${l.water}`)], [Zap, 'listing.electricity', t(`utility.${l.electricity}`)],
    [Route, 'listing.road', t(`road.${l.road}`)], [Fence, 'listing.courtyard', t(`courtyard.${l.courtyard}`)],
    [Ticket, 'listing.visit_fee', l.visit_fee ? t('listing.visit_fee_onsite', { amount: money(l.visit_fee) }) : t('listing.visit_fee_free')],
  ] as const
  const canContact = !mine && l.status === 'published'
  const message = <Link href={account ? `/messages/${l.id}/${account.id}` : `/login?next=/listings/${l.id}`} className="btn-line w-full"><MessageCircle size={20} aria-hidden /> {t('listing.message')}</Link>

  return (
    <div className="mx-auto max-w-5xl sm:px-4 sm:py-6">
      {l.status !== 'published' && <p className="bg-sun-pale m-4 rounded-2xl p-4 font-medium sm:mx-0 sm:mt-0">{t('listing.not_public', { status: t(`status.${l.status}`) })}</p>}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="min-w-0">
          <Gallery photos={l.photos} title={l.title} />
          <div className="space-y-8 px-4 py-5 sm:px-0">
            <section>
              <TrustBadge level={level} t={t} />
              <h1 className="mt-1 text-2xl sm:text-3xl">{l.title}</h1>
              <p className="text-soft">{t(`type.${l.property_type}`)} · {place}</p>
              <dl className="money mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-[auto_auto_auto] sm:justify-between">
                <div className="max-sm:col-span-2"><dt className="text-soft text-sm">{t('cost.rent')}</dt><dd className="font-display text-3xl font-bold whitespace-nowrap">{money(l.monthly_rent)} <span className="text-soft text-base font-normal">{t('cost.per_month')}</span></dd></div>
                <div><dt className="text-soft text-sm">{t('cost.deposit')}</dt><dd className="font-display text-xl font-bold">{money(l.deposit)}</dd></div>
                <div><dt className="text-soft text-sm">{t('cost.total')}</dt><dd className="font-display text-xl font-bold">{money(l.total_move_in ?? 0)}</dd></div>
              </dl>
              <p className={`mt-3 text-sm font-medium ${stale ? 'text-soft' : 'text-leaf'}`}>{t(stale ? 'trust.stale' : 'trust.available', { when: daysAgo(l.availability_confirmed_at, locale) })}</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {[t('listing.bedrooms', { n: l.bedrooms }), t('listing.living', { n: l.living_rooms }), t('listing.baths', { n: l.bathrooms }), l.surface_m2 && t('listing.surface', { n: l.surface_m2 }),
                  t(l.furnished ? 'listing.furnished' : 'listing.unfurnished'), free ? t('listing.free_now') : t('listing.from', { date: formatDate(l.available_from, locale) }), t('listing.min_duration', { n: l.min_duration_months })]
                  .filter(Boolean).map((x) => <li key={x as string} className="chip border-line border bg-white">{x}</li>)}
              </ul>
            </section>

            <ScamBanner t={t} />

            <section>
              <h2 className="mb-3">{t('listing.know')}</h2>
              <dl className="card divide-line divide-y">
                {facts.map(([Icon, label, value]) => (
                  <div key={label} className="flex items-center gap-3 px-4 py-3"><Icon className="text-leaf shrink-0" size={22} aria-hidden /><dt className="text-soft">{t(label)}</dt><dd className="ml-auto text-right font-semibold">{value}</dd></div>
                ))}
              </dl>
            </section>

            <section><h2 className="mb-3">{t('cost.calculator')}</h2><BudgetCalculator costs={l} currency={l.currency} /></section>

            <section><h2 className="mb-2">{t('listing.description')}</h2><p className="max-w-prose leading-relaxed whitespace-pre-line">{l.description}</p>
              {l.house_rules && <><h3 className="mt-5 mb-1 text-lg">{t('listing.rules')}</h3><p className="max-w-prose whitespace-pre-line">{l.house_rules}</p></>}
            </section>

            <section>
              <h2 className="mb-2">{t('listing.location')}</h2>
              {l.public_landmark && <p>{t('listing.landmark', { name: l.public_landmark })}</p>}
              {l.nearby.length > 0 && <p className="mt-1">{t('listing.nearby')} : {l.nearby.map((n) => t(`nearby.${n}` as MessageKey)).join(', ')}</p>}
              {l.approx_lat != null && l.approx_lng != null && <MapView label={t('listing.location')} zone={{ lat: l.approx_lat, lng: l.approx_lng, radius: l.approx_radius_m }} className="border-line mt-3 h-64 rounded-2xl border" />}
              <p className="hint">{t('listing.location_hint')}</p>
            </section>

            <section>
              <h2 className="mb-3">{t('listing.advertiser')}</h2>
              <div className="card p-4">
                <div className="flex items-center gap-4">
                  <Avatar path={l.owner.avatar_path} name={l.owner.display_name} size={64} />
                  <div><p className="font-display text-lg font-bold">{l.owner.display_name}</p><p className="text-soft text-sm">{l.owner.advertiser_type && t(`advertiser.${l.owner.advertiser_type}`)} · {t('listing.since', { date: formatDate(l.owner.created_at, locale, { month: 'long', year: 'numeric' }) })}</p></div>
                </div>
                <ul className="mt-4 space-y-2 text-[15px]">
                  <li><TrustBadge level={level} t={t} /> <span className="text-soft block text-sm">{t(`trust.${level}_d` as MessageKey)}</span></li>
                  {l.onsite_verified_at && l.onsite_method && <li className="font-medium">{t('trust.photos_verified')} · {t(`trust.onsite_${l.onsite_method}`, { date: formatDate(l.onsite_verified_at, locale) })}</li>}
                  {l.has_continuous_video && <li className="flex items-center gap-2 font-medium"><Video size={18} aria-hidden /> {t('trust.video')}</li>}
                  <li>{l.owner.response_rate == null ? t('listing.no_response') : t('listing.response', { n: l.owner.response_rate })}</li>
                  {!mine && <li className="text-soft">{t('listing.phone_hidden')}</li>}
                </ul>
              </div>
              <h3 className="mt-6 mb-2 text-lg">{t('listing.reviews')}</h3>
              {reviews?.length ? (
                <>
                  <p className="mb-2 font-semibold">{t('listing.review_count', { rating: l.owner.rating_avg ?? '', n: l.owner.rating_count })}</p>
                  <ul className="divide-line divide-y">{reviews.map((r) => <li key={r.id} className="py-3"><p className="text-sm font-semibold">{t('review.star', { n: r.rating })} <span className="text-soft font-normal">· {formatDate(r.created_at, locale)}</span></p>{r.comment && <p>{r.comment}</p>}</li>)}</ul>
                </>
              ) : <p className="text-soft">{t('listing.no_reviews')}</p>}
            </section>
            {!mine && <ReportButton listing={l.id} />}
          </div>
        </div>
        <aside className="max-lg:px-4 max-lg:pb-28">
          <div className="space-y-3 lg:card lg:sticky lg:top-20 lg:p-5">
            {mine && <><p className="font-semibold">{t('listing.yours')}</p><Link href={`/publish?id=${l.id}`} className="btn-leaf w-full">{t('listing.edit')}</Link></>}
            {canContact && <><div className="max-lg:hidden"><VisitButton listing={l.id} /></div>{message}</>}
            <div className="flex flex-wrap gap-2 [&>*]:flex-1">
              <SaveButton card={savedCard(l, locale)} label />
              <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener noreferrer" className="btn-line btn-small"><Share2 size={18} aria-hidden /> {t('listing.share')}</a>
            </div>
          </div>
        </aside>
      </div>
      {canContact && <div className="border-line fixed inset-x-0 bottom-0 z-20 border-t bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"><VisitButton listing={l.id} /></div>}
    </div>
  )
}
