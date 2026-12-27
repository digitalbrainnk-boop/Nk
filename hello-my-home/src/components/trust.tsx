import type { MessageKey, T } from '@/lib/i18n'
import type { Listing, Profile } from '@/lib/types'

export type TrustLevel = 0 | 1 | 2 | 3
/** Niveau 3 = le logement lui-même a été contrôlé, en plus de l'identité de l'annonceur. */
export function trustOf(owner: Pick<Profile, 'trust_level'>, listing?: Pick<Listing, 'onsite_verified_at'>): TrustLevel {
  if (owner.trust_level >= 2 && listing?.onsite_verified_at) return 3
  return Math.min(owner.trust_level, 2) as TrustLevel
}

/** La maison se construit avec la confiance : toit = profil, murs = identité, porte = logement. */
export function TrustHouse({ level, size = 22 }: { level: TrustLevel; size?: number }) {
  const on = 'var(--color-leaf)', off = 'none'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0" stroke={level ? on : 'var(--color-soft)'} strokeWidth="1.6" strokeLinejoin="round">
      <path d="M2.5 11 12 3l9.5 8z" fill={level >= 1 ? on : off} />
      <path d="M5 11h14v10H5z" fill={level >= 2 ? on : off} />
      <path d="M9.8 14h4.4v7H9.8z" fill={level >= 3 ? 'var(--color-sun)' : level === 2 ? 'white' : off} />
    </svg>
  )
}
export function TrustBadge({ level, t }: { level: TrustLevel; t: T }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${level ? 'text-leaf' : 'text-soft'}`}>
      <TrustHouse level={level} size={20} />
      {t(`trust.${level}` as MessageKey)}
    </span>
  )
}
