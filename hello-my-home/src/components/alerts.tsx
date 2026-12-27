'use client'
import { useState } from 'react'
import { createAlert, deleteAlert, markNotificationsRead } from '@/actions/listings'
import { useApp } from '@/lib/i18n/client'
import { CountryOptions } from './country-options'
import { CURRENCIES } from '@/lib/money'
import { parseCity } from '@/lib/places'
import { PROPERTY_TYPES } from '@/lib/schemas'
import { ErrorNote, Field } from './form'
import { areaOptions, cityOptions, type PlaceRow } from './place-options'
import { useAction } from './use-action'

export function AlertForm({ places, preset }: { places: PlaceRow[]; preset: Record<string, string | undefined> }) {
  const { locale, currency } = useApp()
  const { act, pending, error, t } = useAction()
  const start = parseCity(preset.city ?? '', locale)
  const [v, setV] = useState({ country_code: preset.country ?? start.country ?? 'BF', city: start.city, neighborhood: preset.area ?? '', property_type: preset.type ?? '', max_rent: preset.max ?? '', currency: preset.cur ?? currency, min_bedrooms: preset.bedrooms ?? '0' })
  const [done, setDone] = useState(false)
  const on = (k: keyof typeof v) => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); setDone(false) }
  return (
    <form id="new" className="card scroll-mt-20 space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); act(() => createAlert(v), () => setDone(true)) }}>
      <h2>{t('alerts.new')}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('search.country')}><select className="input" value={v.country_code} onChange={on('country_code')}><CountryOptions value={v.country_code} /></select></Field>
        <Field label={t('home.city')}><input className="input" required minLength={2} maxLength={80} list="a-cities" autoComplete="off" value={v.city} onChange={on('city')} /></Field>
        <datalist id="a-cities">{cityOptions(places, locale, v.country_code).map((c) => <option key={c.city} value={c.city} />)}</datalist>
        <Field label={t('home.area')}><input className="input" maxLength={80} list="a-areas" autoComplete="off" placeholder={t('home.area_ph')} value={v.neighborhood} onChange={on('neighborhood')} /></Field>
        <datalist id="a-areas">{areaOptions(places, v.city, v.country_code).map((a) => <option key={a} value={a} />)}</datalist>
        <Field label={t('search.type')}><select className="input" value={v.property_type} onChange={on('property_type')}><option value="">{t('search.any')}</option>{PROPERTY_TYPES.map((p) => <option key={p} value={p}>{t(`type.${p}`)}</option>)}</select></Field>
        <Field label={t('home.budget')}><input className="input" type="number" inputMode="numeric" min={1} placeholder={t('home.budget_ph')} value={v.max_rent} onChange={on('max_rent')} /></Field>
        <Field label={t('search.currency')}><select className="input" value={v.currency} onChange={on('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label={t('search.bedrooms')}><input className="input" type="number" inputMode="numeric" min={0} max={50} value={v.min_bedrooms} onChange={on('min_bedrooms')} /></Field>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn-main w-full" disabled={pending}>{t('alerts.create')}</button>
      {done && <p role="status" className="text-leaf font-semibold">{t('alerts.created')}</p>}
    </form>
  )
}
export function DeleteAlert({ id }: { id: string }) {
  const { act, pending, t } = useAction()
  return <button className="link relative min-h-11 shrink-0 px-2 text-sm" disabled={pending} onClick={() => act(() => deleteAlert(id))}>{t('alerts.delete')}</button>
}
export function ReadAll() {
  const { act, pending, t } = useAction()
  return <button className="link min-h-11 text-sm" disabled={pending} onClick={() => act(() => markNotificationsRead())}>{t('alerts.read_all')}</button>
}
