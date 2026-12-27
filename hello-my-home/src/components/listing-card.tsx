import { BedDouble, ImageOff } from 'lucide-react'
import Link from 'next/link'
import type { Locale, MessageKey, T } from '@/lib/i18n'
import { convert, formatMoney, roundApprox, type Rates } from '@/lib/money'
import type { SavedCard } from '@/lib/saved'
import { photoUrl } from '@/lib/storage'
import type { ListingWithOwner } from '@/lib/types'
import { SaveButton } from './save-button'
import { TrustBadge, trustOf } from './trust'

export const savedCard = (l: ListingWithOwner, locale: Locale): SavedCard => ({
  id: l.id, title: l.title, place: `${l.neighborhood}, ${l.city}`, rent: formatMoney(l.monthly_rent, l.currency, locale),
  total: formatMoney(l.total_move_in ?? 0, l.currency, locale), photo: l.photos[0] ? photoUrl(l.photos[0].path, true) : null,
})

type Props = { listing: ListingWithOwner; t: T; locale: Locale; currency: string; rates: Rates; arrival?: boolean; sponsored?: boolean }
export function ListingCard({ listing: l, t, locale, currency, rates, arrival, sponsored }: Props) {
  const cover = l.photos[0]
  const approx = l.currency !== currency ? convert(l.monthly_rent, l.currency, currency, rates) : null
  return (
    <article className="card relative overflow-hidden">
      <div className="bg-leaf-pale relative aspect-[4/3]">
        {cover ? <img src={photoUrl(cover.path, true)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
          : <ImageOff className="text-soft absolute inset-0 m-auto" aria-hidden />}
        {sponsored && l.is_sponsored && <span className="absolute top-3 left-3 rounded-lg bg-white px-2 py-1 text-xs font-semibold">{t('listing.sponsored')}</span>}
      </div>
      <div className="p-4">
        <p className="font-display money text-xl font-bold">
          {formatMoney(l.monthly_rent, l.currency, locale)} <span className="text-soft text-sm font-normal">{t('cost.per_month')}</span>
          {approx != null && <span className="text-soft ml-1 text-sm font-normal">≈ {formatMoney(roundApprox(approx), currency, locale)}</span>}
        </p>
        <h3 className="mt-1 text-base leading-snug font-semibold">
          <Link href={`/listings/${l.id}`} className="after:absolute after:inset-0">{l.title}</Link>
        </h3>
        <p className="text-soft text-sm">{l.neighborhood}, {l.city}</p>
        <dl className="border-line money mt-3 flex justify-between border-t pt-3 text-sm">
          <div><dt className="text-soft">{t('cost.deposit')}</dt><dd className="font-semibold">{formatMoney(l.deposit, l.currency, locale)}</dd></div>
          <div className="text-right"><dt className="text-soft">{t('cost.total')}</dt><dd className="font-semibold">{formatMoney(l.total_move_in ?? 0, l.currency, locale)}</dd></div>
        </dl>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <TrustBadge level={trustOf(l.owner, l)} t={t} />
          <span className="text-soft flex items-center gap-1 text-sm"><BedDouble size={16} aria-hidden /> {t('listing.bedrooms', { n: l.bedrooms })}</span>
        </div>
        {arrival && l.nearby.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">{l.nearby.map((n) => <li key={n} className="chip">{t(`nearby.${n}` as MessageKey)}</li>)}</ul>
        )}
      </div>
      <div className="absolute top-2 right-2"><SaveButton card={savedCard(l, locale)} /></div>
    </article>
  )
}
