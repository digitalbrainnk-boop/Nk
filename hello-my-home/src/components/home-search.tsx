'use client'
import { LocateFixed } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useApp } from '@/lib/i18n/client'
import { CURRENCIES } from '@/lib/money'
import { parseCity } from '@/lib/places'
import { ErrorNote, Field } from './form'
import { areaOptions, cityOptions, type PlaceRow } from './place-options'

export function NearMeButton({ className = 'btn-line w-full', arrival }: { className?: string; arrival?: boolean }) {
  const { t } = useApp()
  const router = useRouter()
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle')
  function locate() {
    if (!navigator.geolocation) return setState('error')
    setState('busy')
    navigator.geolocation.getCurrentPosition(
      // Arrondi à ~100 m : la position précise du visiteur ne quitte pas son téléphone.
      ({ coords: c }) => router.push(`/search?near=${c.latitude.toFixed(3)},${c.longitude.toFixed(3)}${arrival ? '&arrival=1' : ''}`),
      () => setState('error'), { timeout: 15000, maximumAge: 300000 })
  }
  return (
    <>
      <button type="button" className={className} onClick={locate} disabled={state === 'busy'}><LocateFixed size={20} aria-hidden /> {t(state === 'busy' ? 'search.locating' : 'home.near')}</button>
      {state === 'error' && <ErrorNote>{t('err.GEO')}</ErrorNote>}
    </>
  )
}
/** Trois champs, un bouton. Formulaire GET : fonctionne même avant le chargement du JavaScript. */
export function HomeSearch({ places }: { places: PlaceRow[] }) {
  const { t, locale, currency } = useApp()
  const [city, setCity] = useState('')
  return (
    <div className="space-y-3 rounded-3xl bg-white p-4 text-ink shadow-xl sm:p-5">
      <form action="/search" className="space-y-3">
        <Field label={t('home.city')}><input name="city" className="input" list="home-cities" placeholder={t('home.city_ph')} required maxLength={120} autoComplete="off" value={city} onChange={(e) => setCity(e.target.value)} /></Field>
        <datalist id="home-cities">{cityOptions(places, locale).map((c) => <option key={c.label} value={c.label} />)}</datalist>
        <Field label={t('home.area')}><input name="area" className="input" list="home-areas" placeholder={t('home.area_ph')} maxLength={80} autoComplete="off" /></Field>
        <datalist id="home-areas">{areaOptions(places, parseCity(city, locale).city).map((a) => <option key={a} value={a} />)}</datalist>
        <Field label={t('home.budget')}><BudgetInput currency={currency} placeholder={t('home.budget_ph')} /></Field>
        <button className="btn-main min-h-14 w-full text-lg">{t('home.submit')}</button>
      </form>
      <NearMeButton />
    </div>
  )
}
function BudgetInput({ currency, placeholder, ...props }: { currency: string; placeholder: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useApp()
  return (
    <div className="flex gap-2">
      <input {...props} name="max" type="number" inputMode="numeric" min={1} className="input" placeholder={placeholder} />
      <select name="cur" defaultValue={currency} aria-label={t('search.currency')} className="input w-auto shrink-0">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
    </div>
  )
}
