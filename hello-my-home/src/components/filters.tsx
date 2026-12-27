'use client'
import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import type { MessageKey } from '@/lib/i18n'
import { useApp } from '@/lib/i18n/client'
import { CountryOptions } from './country-options'
import { CURRENCIES } from '@/lib/money'
import { parseCity } from '@/lib/places'
import { PROPERTY_TYPES } from '@/lib/schemas'
import { Dialog } from './dialog'
import { Check, Field } from './form'
import { areaOptions, cityOptions, type PlaceRow } from './place-options'

export function Filters({ params, places }: { params: Record<string, string>; places: PlaceRow[] }) {
  const { t, locale, currency } = useApp()
  const [open, setOpen] = useState(false)
  const [country, setCountry] = useState(params.country ?? '')
  const [city, setCity] = useState(params.city ?? '')
  const active = Object.keys(params).filter((k) => !['cur', 'page'].includes(k)).length
  const num = (name: string, label: MessageKey, max = 50) => <Field label={t(label)}><input className="input" type="number" inputMode="numeric" min={1} max={max} name={name} defaultValue={params[name]} /></Field>
  const check = (name: string, label: MessageKey) => <Check name={name} value="1" defaultChecked={params[name] === '1'} label={t(label)} />
  return (
    <>
      <button type="button" className="btn-line btn-small" onClick={() => setOpen(true)}><SlidersHorizontal size={18} aria-hidden /> {t('search.filters')}{active > 0 && ` (${active})`}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('search.filters')}>
        <form action="/search" className="space-y-4">
          <Field label={t('search.country')}>
            <select name="country" className="input" value={country} onChange={(e) => setCountry(e.target.value)}><option value="">{t('search.any')}</option><CountryOptions value={country} /></select>
          </Field>
          <Field label={t('home.city')}><input name="city" className="input" list="f-cities" maxLength={120} autoComplete="off" value={city} onChange={(e) => setCity(e.target.value)} /></Field>
          <datalist id="f-cities">{cityOptions(places, locale, country || undefined).map((c) => <option key={c.label} value={country ? c.city : c.label} />)}</datalist>
          <Field label={t('home.area')}><input name="area" className="input" list="f-areas" maxLength={80} autoComplete="off" defaultValue={params.area} /></Field>
          <datalist id="f-areas">{areaOptions(places, parseCity(city, locale).city, country || undefined).map((a) => <option key={a} value={a} />)}</datalist>
          <Field label={t('search.landmark')}><input name="landmark" className="input" maxLength={80} placeholder={t('search.landmark_ph')} defaultValue={params.landmark} /></Field>
          <div className="grid grid-cols-2 gap-3">
            {num('max', 'home.budget', 1e10)}{num('deposit', 'search.deposit', 1e10)}
            <Field label={t('search.currency')}><select name="cur" className="input" defaultValue={params.cur ?? currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label={t('search.type')}><select name="type" className="input" defaultValue={params.type ?? ''}><option value="">{t('search.any')}</option>{PROPERTY_TYPES.map((p) => <option key={p} value={p}>{t(`type.${p}`)}</option>)}</select></Field>
            {num('bedrooms', 'search.bedrooms')}{num('living', 'search.living', 20)}{num('baths', 'search.baths')}
          </div>
          <div>{check('verified', 'search.verified')}{check('now', 'search.now')}{check('arrival', 'search.arrival')}{check('furnished', 'search.furnished')}{check('water', 'search.water')}{check('power', 'search.power')}</div>
          <div className="sticky -bottom-5 -mx-5 flex gap-3 border-t border-line bg-white p-4">
            <a href="/search" className="btn-line flex-1">{t('search.reset')}</a>
            <button className="btn-main flex-1">{t('search.apply')}</button>
          </div>
        </form>
      </Dialog>
    </>
  )
}
