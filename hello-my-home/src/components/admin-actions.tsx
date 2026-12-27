'use client'
import { useState } from 'react'
import { moderate, openPrivateFile } from '@/actions/admin'
import type { MessageKey } from '@/lib/i18n'
import { ErrorNote, Field } from './form'
import { useAction } from './use-action'

type Kind = Parameters<typeof moderate>[0]['kind']
type Item = { kind: Kind; id: string; label: MessageKey; tone?: 'leaf' | 'alarm'; reason?: boolean; ask?: boolean }
export function ModerationButtons({ items, files = [] }: { items: Item[]; files?: { type: 'kyc' | 'proof' | 'video'; id: string; label: MessageKey }[] }) {
  const { act, pending, error, t } = useAction()
  const [asking, setAsking] = useState<Item | null>(null)
  const [reason, setReason] = useState('')
  const [links, setLinks] = useState<Record<string, string>>({})
  const go = (i: Item) => act(() => moderate({ kind: i.kind, id: i.id, reason: reason || undefined }), () => { setAsking(null); setReason('') })
  const open = (type: 'kyc' | 'proof' | 'video', id: string) => act(() => openPrivateFile(type, id), (r) => { setLinks((o) => ({ ...o, [type]: r.url })); setTimeout(() => setLinks({}), 58000) })
  return (
    <div className="mt-4 space-y-3">
      <ErrorNote>{error}</ErrorNote>
      {files.length > 0 && <div className="flex flex-wrap items-center gap-2">{files.map((f) => links[f.type]
        ? <a key={f.type} href={links[f.type]} target="_blank" rel="noopener noreferrer" className="link py-2">{t(f.label)} ↗</a>
        : <button key={f.type} className="btn-line btn-small" disabled={pending} onClick={() => open(f.type, f.id)}>{t(f.label)}</button>)}
        {Object.keys(links).length > 0 && <span className="text-soft text-sm">{t('admin.link_expires')}</span>}</div>}
      {asking ? (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); go(asking) }}>
          {asking.reason && <Field label={t('admin.reason')}><textarea className="input" rows={2} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
          <div className="flex items-center gap-2">{!asking.reason && <p className="font-semibold">{t('common.confirm_q')}</p>}<button type="button" className="btn-line btn-small" onClick={() => setAsking(null)}>{t('common.cancel')}</button><button className="btn btn-small bg-alarm text-white" disabled={pending}>{t(asking.label)}</button></div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">{items.map((i) => <button key={i.kind} disabled={pending} onClick={() => (i.reason || i.ask ? setAsking(i) : go(i))} className={i.tone === 'leaf' ? 'btn-leaf btn-small' : `btn-line btn-small ${i.tone === 'alarm' ? 'text-alarm' : ''}`}>{t(i.label)}</button>)}</div>
      )}
    </div>
  )
}
