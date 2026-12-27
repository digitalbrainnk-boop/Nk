'use client'
import { useEffect, useState } from 'react'
import { useApp } from '@/lib/i18n/client'

/** Heure dans le fuseau du téléphone, affiché en toutes lettres (inconnu du serveur). */
export function LocalTime({ iso, long = false }: { iso: string; long?: boolean }) {
  const { locale } = useApp()
  const [text, setText] = useState('')
  useEffect(() => {
    setText(new Intl.DateTimeFormat(locale, { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', hour: '2-digit', minute: '2-digit', timeZoneName: long ? 'short' : undefined }).format(new Date(iso)))
  }, [iso, locale, long])
  return <time dateTime={iso}>{text || '\u00a0'}</time>
}
