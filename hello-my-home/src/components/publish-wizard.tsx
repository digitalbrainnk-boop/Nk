'use client'
import { Camera as CameraIcon, CircleCheck, ImagePlus, LocateFixed, Video, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { confirmVideo, createVideoUpload, deletePhoto, saveListing, submitListing } from '@/actions/listings'
import { errorText, type MessageKey } from '@/lib/i18n'
import { useApp } from '@/lib/i18n/client'
import { CountryOptions } from './country-options'
import { CURRENCIES, formatMoney, moveInTotal } from '@/lib/money'
import { normalizePlace, PLACES } from '@/lib/places'
import { COURTYARDS, detailsStep, listingInput, NEARBY, PHOTO_CATEGORIES, placeStep, PROPERTY_TYPES, ROADS, UTILITIES, type ListingInput } from '@/lib/schemas'
import { photoUrl } from '@/lib/storage'
import { createUploadClient } from '@/lib/supabase/client'
import type { Photo } from '@/lib/types'
import { compress, upload } from '@/lib/upload'
import { Camera } from './camera'
import { Check, Choices, ErrorNote, Field } from './form'
import { IdentityForm, type Identity } from './identity-form'
import { MapView } from './map'
import { areaOptions, cityOptions, type PlaceRow } from './place-options'
import { useAction } from './use-action'

/** Champs numériques gardés en texte pendant la saisie ; Zod les convertit. */
export type Draft = { [K in keyof ListingInput]: K extends 'nearby' | 'furnished' | 'exact_lat' | 'exact_lng' | 'property_type' | 'water' | 'electricity' | 'road' | 'courtyard' | 'currency' ? ListingInput[K] | null : string }
type Props = { initial: Draft; id: string | null; status: string | null; reason: string | null; photos: Photo[]; hasVideo: boolean; identity: Identity; places: PlaceRow[] }

export function PublishWizard(p: Props) {
  const { act, pending, error, setError, t } = useAction()
  const [step, setStep] = useState(1)
  const [id, setId] = useState(p.id)
  const [d, setD] = useState(p.initial)
  const [bad, setBad] = useState<string[]>([])
  const [photos, setPhotos] = useState(p.photos)
  const [done, setDone] = useState(false)
  const [ack, setAck] = useState(Number(p.initial.visit_fee) > 0)
  const top = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    top.current?.focus()
    window.scrollTo({ top: 0 })
  }, [step, done])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((o) => ({ ...o, [k]: v }))
    setBad((o) => o.filter((x) => x !== k)) // l'erreur disparaît dès que le champ est corrigé
  }
  const on = (k: keyof Draft) => (e: { target: { value: string } }) => set(k, e.target.value as never)
  const err = (k: string) => (bad.includes(k) ? t(k === 'visit_fee' ? 'err.VISIT_FEE_TOO_HIGH' : 'err.FIELD') : null)
  function valid(schema: typeof placeStep | typeof detailsStep) {
    const r = schema.safeParse(d)
    const issues = r.success ? [] : [...new Set(r.error.issues.map((i) => String(i.path[0])))]
    setBad(issues)
    setError(issues.length ? t(issues.length === 1 && issues[0]!.startsWith('exact_l') ? 'publish.pin_missing' : 'err.INVALID') : null)
    if (issues.length) requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid]')?.focus())
    return !issues.length
  }
  const rooms = new Set(photos.map((x) => x.category).filter((c) => c !== 'other')).size
  const editingLive = !!p.status && !['draft', 'rejected'].includes(p.status)

  if (done) return (
    <div className="py-10 text-center">
      <CircleCheck size={56} className="text-leaf mx-auto" aria-hidden />
      <h1 ref={top} tabIndex={-1} className="mt-3 outline-none">{t('publish.done')}</h1>
      <p className="text-soft mx-auto mt-2 mb-6 max-w-sm">{t('publish.done_hint')}</p>
      <Link href="/profile" className="btn-leaf">{t('publish.see_mine')}</Link>
    </div>
  )
  return (
    <div>
      <p className="text-soft text-sm font-semibold">{t(p.id ? 'publish.edit_title' : 'publish.title')} · {t('publish.step', { n: step })}</p>
      <div className="mt-2 mb-5 grid grid-cols-4 gap-1.5" aria-hidden>{[1, 2, 3, 4].map((n) => <span key={n} className={`h-1.5 rounded-full ${n <= step ? 'bg-leaf' : 'bg-line'}`} />)}</div>
      <h1 ref={top} tabIndex={-1} className="mb-5 text-2xl outline-none">{t(`publish.s${step}` as MessageKey)}</h1>
      {p.reason && step === 1 && <p className="bg-alarm-pale text-alarm mb-5 rounded-xl p-3 font-medium">{t('publish.rejected', { reason: p.reason })}</p>}
      {p.status === 'published' && step === 1 && <p className="bg-sun-pale mb-5 rounded-xl p-3">{t('publish.review_warning')}</p>}

      {step === 1 && <PlaceStep {...{ d, set, on, err, places: p.places }} />}
      {step === 2 && <DetailsStep {...{ d, set, on, err, ack, setAck }} />}
      {step === 3 && id && <PhotoStep {...{ id, photos, setPhotos, hasVideo: p.hasVideo, rooms, setError }} />}
      {step === 4 && id && (
        <IdentityForm publishing identity={p.identity} submit={t(editingLive ? 'profile.save' : 'publish.submit')}
          onSaved={() => { if (editingLive) setDone(true); else act(() => submitListing(id), () => setDone(true)) }} />
      )}
      <div className="mt-6 space-y-3">
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-3">
          {step > 1 && <button type="button" className="btn-line" onClick={() => { setError(null); setBad([]); setStep(step - 1) }}>{t('publish.back')}</button>}
          {step === 1 && <button type="button" className="btn-main flex-1" onClick={() => valid(placeStep) && setStep(2)}>{t('publish.next')}</button>}
          {step === 2 && <button type="button" className="btn-main flex-1" disabled={pending} onClick={() => {
            if (!valid(detailsStep)) return
            if (Number(d.visit_fee) > 0 && !ack) return setError(t('err.VISIT_FEE_ACK'))
            if ( listingInput.safeParse(d).success) act(() => saveListing(id, d as ListingInput), (r) => {
              setId(r.id)
              setStep(3)
            })
          }}>{t('publish.next')}</button>}
          {step === 3 && <button type="button" className="btn-main flex-1" onClick={() => (rooms < 4 ? setError(t('err.PHOTOS_REQUIRED')) : (setError(null), setStep(4)))}>{t('publish.next')}</button>}
        </div>
        {step > 2 && !p.id && <p className="hint">{t('publish.discard')}</p>}
      </div>
    </div>
  )
}

type StepProps = { d: Draft; set: <K extends keyof Draft>(k: K, v: Draft[K]) => void; on: (k: keyof Draft) => (e: { target: { value: string } }) => void; err: (k: string) => string | null }

function PlaceStep({ d, set, on, err, places }: StepProps & { places: PlaceRow[] }) {
  const { t, setError, error } = useAction()
  const { locale } = useApp()
  const [busy, setBusy] = useState(false)
  const known = Object.entries(PLACES[d.country_code] ?? {}).find(([name]) => normalizePlace(name) === normalizePlace(d.city))?.[1]
  const center: [number, number] = known?.at ?? Object.values(PLACES[d.country_code] ?? PLACES.BF!)[0]!.at
  const point = d.exact_lat != null && d.exact_lng != null ? { lat: d.exact_lat, lng: d.exact_lng } : null
  const pick = (p: { lat: number; lng: number }) => { set('exact_lat', +p.lat.toFixed(6)); set('exact_lng', +(((p.lng + 540) % 360) - 180).toFixed(6)) }
  return (
    <div className="space-y-5">
      <Field label={t('search.country')} error={err('country_code')}><select className="input" value={d.country_code} onChange={on('country_code')}><CountryOptions value={d.country_code} /></select></Field>
      <Field label={t('home.city')} error={err('city')}><input className="input" list="p-cities" maxLength={80} autoComplete="off" value={d.city} onChange={on('city')} /></Field>
      <datalist id="p-cities">{cityOptions(places, locale, d.country_code).map((c) => <option key={c.city} value={c.city} />)}</datalist>
      <Field label={t('home.area')} error={err('neighborhood')}><input className="input" list="p-areas" maxLength={80} autoComplete="off" value={d.neighborhood} onChange={on('neighborhood')} /></Field>
      <datalist id="p-areas">{areaOptions(places, d.city, d.country_code).map((a) => <option key={a} value={a} />)}</datalist>
      <Field label={t('publish.landmark')} error={err('public_landmark')}><input className="input" maxLength={120} placeholder={t('publish.landmark_ph')} value={d.public_landmark} onChange={on('public_landmark')} /></Field>
      <fieldset className="card space-y-4 p-4">
        <legend className="font-display px-1 text-lg font-bold">{t('publish.private')}</legend>
        <p className="text-soft -mt-2 text-sm">{t('publish.private_hint')}</p>
        <Field label={t('publish.address')} error={err('address_line')}><input className="input" maxLength={300} autoComplete="off" value={d.address_line} onChange={on('address_line')} /></Field>
        <Field label={t('publish.door')}><input className="input" maxLength={80} value={d.door} onChange={on('door')} /></Field>
        <Field label={t('publish.exact_landmark')}><input className="input" maxLength={300} value={d.exact_landmark} onChange={on('exact_landmark')} /></Field>
        <div>
          <p className="label">{t('publish.pin')}</p>
          <MapView label={t('publish.pin')} picker={{ value: point, center, onPick: pick }} className={`h-72 rounded-xl border ${err('exact_lat') ? 'border-alarm border-2' : 'border-line'}`} />
          <p className="hint">{t('publish.pin_hint')}</p>
          <button type="button" className="btn-line btn-small mt-2" disabled={busy} onClick={() => {
            if (!navigator.geolocation) return setError(t('err.GEO'))
            setBusy(true); setError(null)
            navigator.geolocation.getCurrentPosition(({ coords: c }) => { setBusy(false); pick({ lat: c.latitude, lng: c.longitude }) }, () => { setBusy(false); setError(t('err.GEO')) }, { enableHighAccuracy: true, timeout: 20000 })
          }}><LocateFixed size={18} aria-hidden /> {t(busy ? 'search.locating' : 'publish.use_gps')}</button>
          <ErrorNote>{error}</ErrorNote>
        </div>
      </fieldset>
    </div>
  )
}

function DetailsStep({ d, set, on, err, ack, setAck }: StepProps & { ack: boolean; setAck: (v: boolean) => void }) {
  const { t, locale } = useApp()
  const n = (v: string) => Number(v) || 0
  const total = moveInTotal({ monthly_rent: n(d.monthly_rent), deposit: n(d.deposit), advance: n(d.advance), charges: n(d.charges), agency_fee: n(d.agency_fee), visit_fee: n(d.visit_fee) })
  const num = (k: keyof Draft, label: MessageKey, hint?: string) => <Field label={t(label)} hint={hint} error={err(k)}><input className="input" type="number" inputMode="numeric" min={0} value={d[k] as string} onChange={on(k)} /></Field>
  const pick = <V extends string>(k: 'water' | 'electricity' | 'road' | 'courtyard' | 'property_type', label: MessageKey, prefix: string, options: readonly V[]) => (
    <div><Choices label={t(label)} value={d[k] as V | null} options={options.map((o) => ({ value: o, label: t(`${prefix}.${o}` as MessageKey) }))} onChange={(v) => set(k, v as never)} />{err(k) && <p className="text-alarm mt-1.5 text-sm font-medium">{err(k)}</p>}</div>
  )
  return (
    <div className="space-y-6">
      {pick('property_type', 'search.type', 'type', PROPERTY_TYPES)}
      <Field label={t('publish.f_title')} error={err('title')}><input className="input" maxLength={120} placeholder={t('publish.f_title_ph')} value={d.title} onChange={on('title')} /></Field>
      <Field label={t('publish.f_description')} error={err('description')}><textarea className="input" rows={5} maxLength={4000} placeholder={t('publish.f_description_ph')} value={d.description} onChange={on('description')} /></Field>
      <div className="grid grid-cols-3 gap-3">{num('bedrooms', 'publish.bedrooms')}{num('living_rooms', 'publish.living')}{num('bathrooms', 'publish.baths')}</div>

      <section className="card space-y-4 p-4">
        <h2>{t('publish.costs')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('search.currency')} error={err('currency')}><select className="input" value={d.currency ?? ''} onChange={(e) => set('currency', e.target.value as never)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          {num('monthly_rent', 'publish.rent')}{num('deposit', 'cost.deposit')}{num('advance', 'cost.advance')}{num('charges', 'cost.charges')}{num('agency_fee', 'cost.agency_fee')}
          {num('visit_fee', 'cost.visit_fee', t('publish.visit_fee_hint'))}
        </div>
        {n(d.visit_fee) > 0 && <div className="bg-sun-pale rounded-xl p-3"><p className="text-sm">{t('publish.visit_fee_warn')}</p><Check label={t('publish.visit_fee_ack')} checked={ack} onChange={(e) => setAck(e.target.checked)} /></div>}
        <p className="border-ink font-display money flex justify-between border-t-2 pt-3 text-lg font-bold"><span>{t('cost.total')}</span><span>{formatMoney(total, d.currency ?? 'XOF', locale)}</span></p>
      </section>

      <section className="card space-y-5 p-4">
        <h2>{t('publish.comfort')}</h2>
        {pick('water', 'listing.water', 'utility', UTILITIES)}{pick('electricity', 'listing.electricity', 'utility', UTILITIES)}{pick('road', 'listing.road', 'road', ROADS)}{pick('courtyard', 'listing.courtyard', 'courtyard', COURTYARDS)}
        <Check label={t('listing.furnished')} checked={!!d.furnished} onChange={(e) => set('furnished', e.target.checked)} />
        <fieldset><legend className="label">{t('publish.nearby')}</legend><div className="grid grid-cols-2">{NEARBY.map((x) => <Check key={x} label={t(`nearby.${x}`)} checked={!!d.nearby?.includes(x)} onChange={(e) => set('nearby', e.target.checked ? [...(d.nearby ?? []), x] : (d.nearby ?? []).filter((y) => y !== x))} />)}</div></fieldset>
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('publish.available')} error={err('available_from')}><input className="input" type="date" value={d.available_from} onChange={on('available_from')} /></Field>
        {num('min_duration_months', 'publish.duration')}{num('surface_m2', 'publish.surface')}
      </div>
      <Field label={t('publish.rules')} error={err('house_rules')}><textarea className="input" rows={3} maxLength={1000} value={d.house_rules} onChange={on('house_rules')} /></Field>
    </div>
  )
}

type PhotoProps = { id: string; photos: Photo[]; setPhotos: React.Dispatch<React.SetStateAction<Photo[]>>; hasVideo: boolean; rooms: number; setError: (e: string | null) => void }
function PhotoStep({ id, photos, setPhotos, hasVideo, rooms, setError }: PhotoProps) {
  const { t, act } = useAction()
  const [camera, setCamera] = useState<(typeof PHOTO_CATEGORIES)[number] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [video, setVideo] = useState<'none' | 'busy' | 'ok'>(hasVideo ? 'ok' : 'none')

  async function send(files: Blob[], category: string, live: boolean) {
    setBusy(category); setError(null)
    for (const file of files) {
      const r = await upload({ kind: 'photo', listing: id, category, live: live ? '1' : '0', file: await compress(file) }).catch(() => ({ ok: false as const, error: 'OFFLINE' }))
      if (r.ok && r.photo) { const added = r.photo; setPhotos((o) => [...o, added]) }
      else if (!r.ok) { setError(errorText(t, r.error)); break }
    }
    setBusy(null)
  }
  async function sendVideo(file?: File) {
    if (!file) return
    if (file.size > 50 * 1024 * 1024) return setError(t('err.BAD_FILE'))
    setVideo('busy'); setError(null)
    const slot = await createVideoUpload(id, file.type).catch(() => ({ ok: false as const, error: 'OFFLINE' }))
    let code = slot.ok ? null : slot.error
    if (slot.ok) {
      const { error } = await createUploadClient().storage.from('listing-videos').uploadToSignedUrl(slot.path, slot.token, file, { contentType: file.type })
      if (error) code = 'GENERIC'
      else { const r = await confirmVideo(id, slot.path); if (!r.ok) code = r.error }
    }
    setVideo(code ? 'none' : 'ok')
    if (code) setError(errorText(t, code))
  }
  return (
    <div className="space-y-4">
      <p>{t('publish.photos_hint')} {t('publish.live_hint')}</p>
      <p className="font-semibold" role="status">{t('publish.photos_count', { n: Math.min(rooms, 4) })}</p>
      {PHOTO_CATEGORIES.map((c) => {
        const mine = photos.filter((x) => x.category === c)
        return (
          <section key={c} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto text-base">{t(`photo.${c}`)}</h2>
              <button type="button" className="btn-leaf btn-small" disabled={!!busy} onClick={() => setCamera(c)}><CameraIcon size={18} aria-hidden /> {t('publish.take')}</button>
              <label className="btn-line btn-small has-focus-visible:outline-sun has-focus-visible:outline-3">
                <input type="file" accept="image/*" multiple className="sr-only" data-category={c} disabled={!!busy} onChange={(e) => { void send([...(e.target.files ?? [])], c, false); e.target.value = '' }} />
                <ImagePlus size={18} aria-hidden /> {t(busy === c ? 'publish.uploading' : 'publish.choose')}
              </label>
            </div>
            {mine.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {mine.map((x) => (
                  <li key={x.id} className="relative">
                    <img src={photoUrl(x.path, true)} alt={t(`photo.${c}`)} className="aspect-square w-full rounded-xl object-cover" />
                    {x.captured_live && <span className="bg-leaf absolute bottom-1 left-1 rounded px-1.5 text-xs font-semibold text-white">{t('publish.live')}</span>}
                    <button type="button" aria-label={t('publish.remove')} onClick={() => act(() => deletePhoto(x.id), () => setPhotos((o) => o.filter((y) => y.id !== x.id)))} className="absolute top-0 right-0 grid size-11 place-items-center"><span className="grid size-7 place-items-center rounded-full bg-black/70 text-white"><X size={16} aria-hidden /></span></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
      <section className="card p-4">
        <h2 className="text-base">{t('publish.video')}</h2>
        <p className="hint mb-3">{t('publish.video_hint')}</p>
        {video === 'ok' ? <p className="text-leaf flex items-center gap-2 font-semibold"><CircleCheck size={20} aria-hidden /> {t('publish.video_ok')}</p> : (
          <label className="btn-line btn-small has-focus-visible:outline-sun has-focus-visible:outline-3">
            <input type="file" accept="video/mp4,video/webm,video/quicktime" capture="environment" className="sr-only" disabled={video === 'busy'} onChange={(e) => { void sendVideo(e.target.files?.[0]); e.target.value = '' }} />
            <Video size={18} aria-hidden /> {t(video === 'busy' ? 'publish.uploading' : 'publish.video_add')}
          </label>
        )}
      </section>
      <Camera open={!!camera} title={camera ? t(`photo.${camera}`) : ''} onClose={() => setCamera(null)} onShot={(b) => camera && void send([b], camera, true)} />
    </div>
  )
}
