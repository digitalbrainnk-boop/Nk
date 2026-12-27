'use client'
import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { reportListing } from '@/actions/listings'
import type { MessageKey } from '@/lib/i18n'
import { REPORT_REASONS } from '@/lib/schemas'
import { Dialog } from './dialog'
import { ErrorNote, Field } from './form'
import { useAction } from './use-action'

export function ReportButton({ listing, visit, className = 'text-alarm inline-flex min-h-11 items-center gap-2 text-sm font-semibold' }: { listing: string; visit?: string; className?: string }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number] | null>(null)
  const [details, setDetails] = useState('')
  const [done, setDone] = useState(false)
  const { act, pending, error, t } = useAction()
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><TriangleAlert size={18} aria-hidden /> {t('report.button')}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('report.title')}>
        {done ? <p className="py-4" role="status">{t('report.done')}</p> : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (reason) act(() => reportListing({ listing, visit, reason, details }), () => setDone(true)) }}>
            <div className="space-y-2">
              {REPORT_REASONS.map((r) => (
                <label key={r} className="border-line has-checked:border-alarm has-checked:bg-alarm-pale has-focus-visible:outline-sun flex min-h-12 items-center rounded-xl border px-4 has-focus-visible:outline-3">
                  <input type="radio" name="reason" className="sr-only" checked={reason === r} onChange={() => setReason(r)} />
                  {t(`reason.${r}` as MessageKey)}
                </label>
              ))}
            </div>
            {reason && <Field label={t('report.details')}><textarea className="input" rows={2} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} /></Field>}
            <ErrorNote>{error}</ErrorNote>
            <button className="btn bg-alarm w-full text-white" disabled={!reason || pending}>{t('report.send')}</button>
            <p className="hint">{t('report.hint')}</p>
          </form>
        )}
      </Dialog>
    </>
  )
}
