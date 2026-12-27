'use client'
import { useState } from 'react'
import { requestVisit } from '@/actions/exchange'
import { useApp } from '@/lib/i18n/client'
import { DateTimeInput } from './date-time-input'
import { Dialog } from './dialog'
import { ErrorNote, Field } from './form'
import { ScamBanner } from './scam-banner'
import { useAction } from './use-action'

export function VisitButton({ listing, className = 'btn-main w-full' }: { listing: string; className?: string }) {
  const { loggedIn } = useApp()
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const { act, pending, error, router, t } = useAction()
  return (
    <>
      <button type="button" className={className} onClick={() => (loggedIn ? setOpen(true) : router.push(`/login?next=/listings/${listing}`))}>{t('listing.visit')}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('listing.visit')}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (at) act(() => requestVisit({ listing, at, note }), (r) => router.push(`/visits/${r.id}`)) }}>
          <Field label={t('visit.when')} hint={t('visit.tz')}><DateTimeInput onValue={setAt} /></Field>
          <Field label={t('visit.note')}><textarea className="input" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn-main w-full" disabled={pending || !at}>{t('visit.send')}</button>
          <p className="hint">{t('visit.free')}</p>
          <ScamBanner t={t} />
        </form>
      </Dialog>
    </>
  )
}
