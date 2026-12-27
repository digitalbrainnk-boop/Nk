'use client'
import { CircleCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { signOut } from '@/actions/auth'
import { manageListing } from '@/actions/listings'
import { sendPhoneCode, verifyPhoneCode } from '@/actions/profile'
import { errorText } from '@/lib/i18n'
import { useApp } from '@/lib/i18n/client'
import { writeSaved } from '@/lib/saved'
import { KYC_DOCUMENTS } from '@/lib/schemas'
import { compress, upload } from '@/lib/upload'
import { ErrorNote, Field } from './form'
import { useAction } from './use-action'

export function PhoneCheck({ phone, verified, enabled }: { phone: string | null; verified: boolean; enabled: boolean }) {
  const { act, pending, error, t } = useAction()
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  if (verified) return <p className="text-leaf flex items-center gap-2 font-semibold"><CircleCheck size={18} aria-hidden /> {t('profile.phone_ok')}</p>
  if (!phone) return null
  if (!enabled) return <p className="text-soft text-sm">{t('profile.phone_wait')}</p>
  return (
    <div className="space-y-3">
      {sent ? (
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); act(() => verifyPhoneCode(phone, code)) }}>
          <Field label={t('profile.code')} className="flex-1"><input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required value={code} onChange={(e) => setCode(e.target.value)} /></Field>
          <button className="btn-leaf" disabled={pending}>{t('profile.code_check')}</button>
        </form>
      ) : <button className="btn-line btn-small" disabled={pending} onClick={() => act(() => sendPhoneCode(phone), () => setSent(true))}>{t('profile.phone_verify')}</button>}
      <ErrorNote>{error}</ErrorNote>
    </div>
  )
}
export function KycForm() {
  const { t } = useApp()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const file = f.get('file') as File, proof = f.get('proof') as File
    setBusy(true); setError(null)
    // Les PDF partent tels quels ; compress() rend l'original quand ce n'est pas une image.
    const r = await upload({ kind: 'kyc', document_type: String(f.get('type')), file: await compress(file, 2400), ...(proof?.size ? { proof: await compress(proof, 2000) } : {}) }).catch(() => ({ ok: false as const, error: 'OFFLINE' }))
    setBusy(false)
    if (r.ok) router.refresh(); else setError(errorText(t, r.error))
  }
  return (
    <form className="space-y-4" onSubmit={submit}>
      <p className="text-soft text-sm">{t('profile.kyc_hint')}</p>
      <Field label={t('profile.kyc_type')}><select name="type" className="input">{KYC_DOCUMENTS.map((d) => <option key={d} value={d}>{t(`doc.${d}`)}</option>)}</select></Field>
      <Field label={t('profile.kyc_file')}><input name="file" type="file" accept="image/*,application/pdf" required className="input" /></Field>
      <Field label={t('profile.kyc_proof')}><input name="proof" type="file" accept="image/*,application/pdf" className="input" /></Field>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn-leaf" disabled={busy}>{t(busy ? 'publish.uploading' : 'profile.kyc_send')}</button>
    </form>
  )
}
export function ListingActions({ id, status }: { id: string; status: string }) {
  const { act, pending, error, t } = useAction()
  const [ask, setAsk] = useState<'rented' | 'archived' | 'delete' | null>(null)
  const go = (a: Parameters<typeof manageListing>[1]) => act(() => manageListing(id, a), () => setAsk(null))
  const b = 'btn-line btn-small'
  return (
    <div className="mt-3 space-y-2">
      <ErrorNote>{error}</ErrorNote>
      {ask ? (
        <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{t(ask === 'rented' ? 'profile.mark_rented' : ask === 'archived' ? 'profile.archive' : 'profile.delete')} : {t('common.confirm_q')}</p><button className="btn-leaf btn-small" disabled={pending} onClick={() => go(ask)}>{t('common.yes')}</button><button className={b} onClick={() => setAsk(null)}>{t('common.cancel')}</button></div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {status === 'published' && <button className="btn-leaf btn-small" disabled={pending} onClick={() => go('available')}>{t('profile.still_available')}</button>}
          {['draft', 'rejected', 'published', 'pending_review', 'rented'].includes(status) && <a className={b} href={`/publish?id=${id}`}>{t('listing.edit')}</a>}
          {['published', 'pending_review'].includes(status) && <button className={b} onClick={() => setAsk('rented')}>{t('profile.mark_rented')}</button>}
          {['published', 'pending_review', 'rented'].includes(status) && <button className={b} onClick={() => setAsk('archived')}>{t('profile.archive')}</button>}
          {['rented', 'archived'].includes(status) && <button className={b} disabled={pending} onClick={() => go('relist')}>{t('profile.relist')}</button>}
          {['draft', 'rejected'].includes(status) && <button className={b} onClick={() => setAsk('delete')}>{t('profile.delete')}</button>}
        </div>
      )}
    </div>
  )
}
export function SignOut() {
  const { t } = useApp()
  // Téléphone partagé : les favoris locaux partent avec la session.
  return <form action={signOut} onSubmit={() => writeSaved([])}><button className="btn-line">{t('profile.logout')}</button></form>
}
