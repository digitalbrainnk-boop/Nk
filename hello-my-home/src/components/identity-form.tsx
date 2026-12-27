'use client'
import { useState } from 'react'
import { saveIdentity } from '@/actions/profile'
import { errorText } from '@/lib/i18n'
import { ADVERTISERS, identityInput } from '@/lib/schemas'
import { compress, upload } from '@/lib/upload'
import { Avatar } from './avatar'
import { Choices, ErrorNote, Field } from './form'
import { useAction } from './use-action'

export type Identity = { display_name: string; avatar_path: string | null; advertiser_type: (typeof ADVERTISERS)[number] | null; bio: string | null; contact_phone: string | null; whatsapp_phone: string | null; kyc_verified: boolean }
export function IdentityForm({ identity, publishing, submit, onSaved }: { identity: Identity; publishing?: boolean; submit: string; onSaved?: () => void }) {
  const { act, pending, error, setError, router, t } = useAction()
  const [v, setV] = useState({ ...identity, bio: identity.bio ?? '', contact_phone: identity.contact_phone ?? '', whatsapp_phone: identity.whatsapp_phone ?? '' })
  const [bad, setBad] = useState<string[]>([])
  const [sending, setSending] = useState(false)
  const [saved, setSaved] = useState(false)
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); setSaved(false) }
  const err = (k: string) => (bad.includes(k) ? t('err.FIELD') : null)
  async function photo(file?: File) {
    if (!file) return
    setSending(true); setError(null)
    const r = await upload({ kind: 'avatar', file: await compress(file, 800) }).catch(() => ({ ok: false as const, error: 'OFFLINE' }))
    setSending(false)
    if (r.ok) { setV((o) => ({ ...o, avatar_path: r.path! })); router.refresh() } else setError(errorText(t, r.error))
  }
  function save() {
    const parsed = identityInput.safeParse(v)
    const issues = parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0]))
    if (publishing && !v.contact_phone) issues.push('contact_phone')
    setBad(issues)
    if (issues.length) return setError(t('err.INVALID'))
    if (publishing && (!v.avatar_path || !v.advertiser_type)) return setError(t('err.IDENTITY_REQUIRED'))
    act(() => saveIdentity(v), () => { setSaved(true); onSaved?.() })
  }
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save() }}>
      <div className="flex items-center gap-4">
        <Avatar path={v.avatar_path} name={v.display_name} size={72} />
        <label className="btn-line btn-small has-focus-visible:outline-sun has-focus-visible:outline-3">
          <input type="file" accept="image/*" className="sr-only" disabled={sending} onChange={(e) => { void photo(e.target.files?.[0]); e.target.value = '' }} />
          {t(sending ? 'publish.uploading' : v.avatar_path ? 'profile.photo_change' : 'profile.photo')}
        </label>
      </div>
      <Field label={t('profile.name')} hint={identity.kyc_verified ? t('profile.name_locked') : undefined} error={err('display_name')}><input className="input" autoComplete="name" maxLength={80} required readOnly={identity.kyc_verified} value={v.display_name} onChange={set('display_name')} /></Field>
      <Choices label={t('profile.role')} value={v.advertiser_type ?? 'none'} onChange={(x) => setV({ ...v, advertiser_type: x === 'none' ? null : x })}
        options={[...(publishing ? [] : [{ value: 'none' as const, label: t('profile.role_none') }]), ...ADVERTISERS.map((a) => ({ value: a, label: t(`advertiser.${a}`) }))]} />
      <Field label={t('profile.phone')} hint={t('profile.phone_hint')} error={err('contact_phone')}><input className="input" type="tel" autoComplete="tel" value={v.contact_phone} onChange={set('contact_phone')} /></Field>
      <Field label={t('profile.whatsapp')} error={err('whatsapp_phone')}><input className="input" type="tel" value={v.whatsapp_phone} onChange={set('whatsapp_phone')} /></Field>
      {!publishing && <Field label={t('profile.bio')}><textarea className="input" rows={3} maxLength={500} value={v.bio} onChange={set('bio')} /></Field>}
      <ErrorNote>{error}</ErrorNote>
      <button className={publishing ? 'btn-main w-full' : 'btn-leaf'} disabled={pending || sending}>{submit}</button>
      {saved && !publishing && <span role="status" className="text-leaf ml-3 font-semibold">{t('profile.saved')}</span>}
    </form>
  )
}
