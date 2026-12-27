'use client'
import { MapPin, Phone, Printer, Star } from 'lucide-react'
import { useState } from 'react'
import { revealContact, sendReview, updateVisit, type Contact } from '@/actions/exchange'
import { DateTimeInput } from './date-time-input'
import { ErrorNote, Field } from './form'
import { useAction } from './use-action'

export function VisitActions({ visit, status, myTurn, past }: { visit: string; status: string; myTurn: boolean; past: boolean }) {
  const { act, pending, error, t } = useAction()
  const [proposing, setProposing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [at, setAt] = useState<string | null>(null)
  const go = (action: 'confirm' | 'cancel' | 'complete') => act(() => updateVisit({ visit, action }), () => setCancelling(false))
  if (status !== 'pending' && status !== 'confirmed') return null
  return (
    <div className="space-y-3">
      <ErrorNote>{error}</ErrorNote>
      {status === 'pending' && myTurn && !past && <button className="btn-main w-full" disabled={pending} onClick={() => go('confirm')}>{t('visit.confirm')}</button>}
      {status === 'confirmed' && past && <button className="btn-main w-full" disabled={pending} onClick={() => go('complete')}>{t('visit.complete')}</button>}
      {proposing ? (
        <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); if (at) act(() => updateVisit({ visit, action: 'propose', at }), () => setProposing(false)) }}>
          <Field label={t('visit.when')} hint={t('visit.tz')}><DateTimeInput onValue={setAt} /></Field>
          <div className="flex gap-2"><button type="button" className="btn-line" onClick={() => setProposing(false)}>{t('common.cancel')}</button><button className="btn-leaf flex-1" disabled={pending || !at}>{t('visit.propose_send')}</button></div>
        </form>
      ) : cancelling ? (
        <div className="card flex flex-wrap items-center gap-3 p-4"><p className="mr-auto font-semibold">{t('common.confirm_q')}</p><button className="btn-line" onClick={() => setCancelling(false)}>{t('publish.back')}</button><button className="btn bg-alarm text-white" disabled={pending} onClick={() => go('cancel')}>{t('visit.cancel')}</button></div>
      ) : (
        <div className="flex flex-wrap gap-2 [&>*]:flex-1">
          <button className="btn-line btn-small" onClick={() => setProposing(true)}>{t('visit.propose')}</button>
          <button className="btn-line btn-small" onClick={() => setCancelling(true)}>{t('visit.cancel')}</button>
        </div>
      )}
    </div>
  )
}
export function RevealContact({ visit }: { visit: string }) {
  const { act, pending, error, t } = useAction()
  const [c, setC] = useState<Contact | null>(null)
  if (!c) return <div className="space-y-3"><ErrorNote>{error}</ErrorNote><button className="btn-leaf w-full" disabled={pending} onClick={() => act(() => revealContact(visit), (r) => setC(r.contact))}>{t('visit.reveal')}</button></div>
  const wa = (c.whatsapp ?? c.phone)?.replace('+', '')
  return (
    <div className="space-y-4">
      <p className="flex gap-2"><MapPin className="text-leaf mt-0.5 shrink-0" size={20} aria-hidden /><span><strong>{c.address}</strong>{c.door && `, ${c.door}`}{c.landmark && <span className="text-soft block">{c.landmark}</span>}</span></p>
      <p className="flex gap-2"><Phone className="text-leaf mt-0.5 shrink-0" size={20} aria-hidden /><strong>{c.phone ?? t('visit.no_phone')}</strong></p>
      <div className="no-print flex flex-wrap gap-2 [&>*]:flex-1">
        {c.phone && <a className="btn-leaf btn-small" href={`tel:${c.phone}`}>{t('visit.call')}</a>}
        {wa && <a className="btn-line btn-small" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}`}>{t('visit.whatsapp')}</a>}
        <a className="btn-line btn-small" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/directions?to=${c.lat}%2C${c.lng}#map=17/${c.lat}/${c.lng}`}>{t('visit.route')}</a>
      </div>
    </div>
  )
}
export function ReviewForm({ visit }: { visit: string }) {
  const { act, pending, error, t } = useAction()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  return (
    <form className="card space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); act(() => sendReview({ visit, rating, comment })) }}>
      <h2>{t('review.title')}</h2>
      <fieldset><legend className="label">{t('review.rating')}</legend>
        <div className="flex">{[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="has-focus-visible:outline-sun grid size-12 place-items-center rounded-lg has-focus-visible:outline-3"><input type="radio" name="rating" className="sr-only" aria-label={t('review.star', { n })} checked={rating === n} onChange={() => setRating(n)} /><Star size={30} aria-hidden className={n <= rating ? 'fill-sun text-sun-dark' : 'text-soft'} /></label>
        ))}</div>
      </fieldset>
      <Field label={t('review.comment')}><textarea className="input" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn-main w-full" disabled={!rating || pending}>{t('review.send')}</button>
    </form>
  )
}
export function PrintButton() {
  const { t } = useAction()
  return <button type="button" className="btn-line btn-small no-print" onClick={() => window.print()}><Printer size={18} aria-hidden /> {t('visit.print')}</button>
}
