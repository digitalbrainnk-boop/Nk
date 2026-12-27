'use client'
import { useEffect, useState } from 'react'
import { useApp } from '@/lib/i18n/client'
import { countries, countryName } from '@/lib/places'

/** Liste complétée après affichage : le serveur et le navigateur n'orthographient ni ne trient pas tous les pays pareil. */
export function CountryOptions({ value }: { value: string }) {
  const { locale } = useApp()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const list = ready ? countries(locale) : value ? [{ code: value, name: countryName(value, locale) }] : []
  return list.map((c) => <option key={c.code} value={c.code} suppressHydrationWarning>{c.name}</option>)
}
