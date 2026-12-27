'use client'
import { useState } from 'react'
import { sendCode, verifyCode } from '@/actions/auth'
import { ErrorNote, Field } from './form'
import { useAction } from './use-action'

export function LoginForm({ next, phoneLogin, failed }: { next: string; phoneLogin: boolean; failed: boolean }) {
  const { act, pending, error, setError, t } = useAction()
  const [byPhone, setByPhone] = useState(false)
  const [value, setValue] = useState('')
  const [name, setName] = useState('')
  const [to, setTo] = useState<string | null>(null)
  const [code, setCode] = useState('')
  // Rechargement complet : l'en-tête et toutes les pages repartent avec la nouvelle session.
  if (to) return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => verifyCode({ to, code }), () => window.location.assign(next)) }}>
      <Field label={t('login.code')} hint={t('login.code_hint', { to })}>
        <input className="input text-center text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn-main w-full" disabled={pending}>{t('login.verify')}</button>
      <button type="button" className="link py-2" onClick={() => { setTo(null); setCode(''); setError(null) }}>{t('login.change')}</button>
      <p className="hint">{t('login.safe')}</p>
    </form>
  )
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => sendCode({ [byPhone ? 'phone' : 'email']: value, name, next }), (r) => setTo(r.to)) }}>
      <p className="text-soft">{t('login.hint')}</p>
      {byPhone
        ? <Field key="p" label={t('login.phone')} hint={t('profile.phone_hint')}><input className="input" type="tel" autoComplete="tel" required value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        : <Field key="e" label={t('login.email')}><input className="input" type="email" autoComplete="email" required value={value} onChange={(e) => setValue(e.target.value)} /></Field>}
      <Field label={t('login.name')}><input className="input" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <ErrorNote>{error ?? (failed ? t('err.BAD_CODE') : null)}</ErrorNote>
      <button className="btn-main w-full" disabled={pending}>{t('login.send')}</button>
      {phoneLogin && <button type="button" className="link py-2" onClick={() => { setByPhone(!byPhone); setValue('') }}>{t(byPhone ? 'login.by_email' : 'login.by_phone')}</button>}
    </form>
  )
}
