import type { MessageKey } from './fr'
import type { Locale } from './types'

export { LOCALES, type Locale } from './types'
export type { MessageKey }

// Aucun dictionnaire n'est importé ici : ce fichier part dans le navigateur.
export type T = (key: MessageKey, vars?: Record<string, string | number>) => string
export function translator(dict: Record<MessageKey, string>): T {
  return (key, vars) => (dict[key] ?? key).replace(/\{(\w+)\}/g, (m, k: string) => String(vars?.[k] ?? m))
}
export function errorText(t: T, code: string) {
  const key = `err.${code}` as MessageKey
  const text = t(key)
  return text === key ? t('err.GENERIC') : text
}

export function formatDate(iso: string, locale: Locale, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...opts }).format(new Date(iso))
}
export function daysAgo(iso: string, locale: Locale) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 864e5))
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-days, 'day')
}
