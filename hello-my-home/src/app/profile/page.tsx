import { Check } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { IdentityForm } from '@/components/identity-form'
import { KycForm, ListingActions, PhoneCheck, SignOut } from '@/components/profile-sections'
import { TrustHouse, type TrustLevel } from '@/components/trust'
import { flags } from '@/lib/flags'
import { daysAgo, type MessageKey } from '@/lib/i18n'
import { getI18n } from '@/lib/i18n/server'
import { getIdentity } from '@/lib/identity'
import { formatMoney } from '@/lib/money'
import { requireAccount } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('profile.title') } }
export default async function ProfilePage() {
  const me = await requireAccount('/profile')
  const db = await getDb()
  const [{ t, locale }, identity, { data: listings }, { data: kyc }] = await Promise.all([
    getI18n(), getIdentity(me.id),
    db.from('listings').select('id, title, status, monthly_rent, currency, neighborhood, city, availability_confirmed_at, rejection_reason, onsite_verified_at').eq('owner_id', me.id).order('created_at', { ascending: false }),
    db.from('kyc_verifications').select('status, review_note').eq('user_id', me.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  const reached = [identity.phone_verified && !!identity.avatar_path, identity.kyc_verified, !!listings?.some((l) => l.onsite_verified_at)]
  return (
    <div className="page-narrow space-y-8">
      <h1>{t('profile.title')}</h1>
      <section>
        <h2 className="mb-3">{t('profile.trust')}</h2>
        <ol className="card divide-line divide-y">
          {([1, 2, 3] as TrustLevel[]).map((n) => (
            <li key={n} className="flex items-center gap-3 p-4"><TrustHouse level={reached[n - 1] ? n : 0} size={32} /><div><p className="font-semibold">{t(`trust.${n}` as MessageKey)}</p><p className="text-soft text-sm">{t(`trust.${n}_d` as MessageKey)}</p></div>{reached[n - 1] && <Check className="text-leaf ml-auto" aria-hidden />}</li>
          ))}
        </ol>
      </section>
      <section>
        <h2 className="mb-3">{t('profile.listings')}</h2>
        {listings?.length ? (
          <ul className="space-y-3">
            {listings.map((l) => (
              <li key={l.id} className="card p-4">
                <div className="flex justify-between gap-3"><Link href={`/listings/${l.id}`} className="font-semibold">{l.title}</Link><span className="chip shrink-0 self-start font-semibold">{t(`status.${l.status}`)}</span></div>
                <p className="text-soft text-sm">{l.neighborhood}, {l.city} · {formatMoney(l.monthly_rent, l.currency, locale)}</p>
                {l.status === 'published' && <p className="text-soft text-sm">{t('trust.available', { when: daysAgo(l.availability_confirmed_at, locale) })}</p>}
                {l.status === 'rejected' && l.rejection_reason && <p className="text-alarm mt-1 font-medium">{t('publish.rejected', { reason: l.rejection_reason })}</p>}
                <ListingActions id={l.id} status={l.status} />
              </li>
            ))}
          </ul>
        ) : <p className="text-soft">{t('profile.no_listings')} <Link href="/publish" className="link">{t('publish.title')}</Link></p>}
      </section>
      <section className="card space-y-4 p-4"><h2>{t('profile.identity')}</h2><IdentityForm identity={identity} submit={t('profile.save')} /><PhoneCheck phone={identity.contact_phone} verified={identity.phone_verified} enabled={flags.phoneLogin} /></section>
      {!identity.kyc_verified && (
        <section className="card space-y-3 p-4">
          <h2>{t('profile.kyc')}</h2>
          {kyc?.status === 'pending' ? <p role="status">{t('profile.kyc_pending')}</p> : <>{kyc?.status === 'rejected' && <p className="text-alarm font-medium">{t('profile.kyc_rejected', { reason: kyc.review_note ?? '' })}</p>}<KycForm /></>}
        </section>
      )}
      <SignOut />
    </div>
  )
}
