import type { Locale } from './i18n/types'

export const CURRENCIES = ['XOF', 'XAF', 'EUR', 'USD', 'CAD', 'GBP', 'CHF', 'MAD', 'GHS', 'NGN', 'GNF'] as const
export type Currency = (typeof CURRENCIES)[number]
export type Rates = Record<string, number> // unités pour 1 EUR

const NO_CENTS = new Set(['XOF', 'XAF', 'GNF', 'NGN'])
export function formatMoney(amount: number, currency: string, locale: Locale) {
  const whole = NO_CENTS.has(currency) || Number.isInteger(amount)
  const tidy = (x: string) => x.replace(/\u202f/g, '\u00a0') // même espace partout, serveur comme navigateur
  const n = new Intl.NumberFormat(locale, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(amount)
  if (currency === 'XOF' || currency === 'XAF') return tidy(`${n}\u00a0FCFA`)
  return tidy(new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(amount))
}
export function convert(amount: number, from: string, to: string, rates: Rates) {
  if (from === to) return amount
  const a = rates[from], b = rates[to]
  return a && b ? (amount / a) * b : null
}
/** Arrondi lisible pour une valeur indicative : 228,67 → 229 ; 65 595,7 → 65 600. */
export function roundApprox(n: number) {
  return n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n)
}
export type Costs = { monthly_rent: number; deposit: number; advance: number; charges: number; agency_fee: number; visit_fee: number }
export const COST_KEYS = ['monthly_rent', 'deposit', 'advance', 'charges', 'agency_fee', 'visit_fee'] as const
/** Même formule que la colonne calculée listings.total_move_in. */
export const moveInTotal = (c: Costs) => COST_KEYS.reduce((sum, k) => sum + (Number(c[k]) || 0), 0)
export const VISIT_FEE_MAX_PERCENT = 10 // doit suivre app_settings.visit_fee_max_percent
