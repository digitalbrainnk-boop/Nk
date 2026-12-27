import 'server-only'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import { CURRENCIES, type Currency } from '../money'
import { en } from './en'
import { fr } from './fr'
import { LOCALES, translator, type Locale, type MessageKey } from './index'

// Ajouter une langue : créer xx.ts (TypeScript signale toute clé manquante), puis l'inscrire ici et dans types.ts.
const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = { fr, en }

export const getI18n = cache(async () => {
  const saved = (await cookies()).get('locale')?.value
  let locale = LOCALES.find((l) => l === saved)
  if (!locale) {
    const accepted = ((await headers()).get('accept-language') ?? '').split(',').map((s) => s.trim().slice(0, 2).toLowerCase())
    locale = accepted.map((a) => LOCALES.find((l) => l === a)).find(Boolean) ?? 'fr'
  }
  const dict = DICTIONARIES[locale]
  return { locale, dict, t: translator(dict) }
})
export const getCurrency = cache(async (): Promise<Currency> => {
  const saved = (await cookies()).get('currency')?.value
  return CURRENCIES.find((c) => c === saved) ?? 'XOF'
})
