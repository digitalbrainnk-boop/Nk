'use client'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { setPreference } from '@/actions/auth'
import { useApp } from '@/lib/i18n/client'
import { CURRENCIES } from '@/lib/money'

export function Preferences() {
  const { t, locale, currency } = useApp()
  const router = useRouter()
  const [pending, start] = useTransition()
  const set = (key: 'locale' | 'currency') => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value
    start(async () => { await setPreference(key, value); router.refresh() })
  }
  return (
    <div className="flex flex-wrap gap-3" aria-busy={pending}>
      <label className="flex items-center gap-2 text-sm">{t('profile.language')}
        <select className="input min-h-11 w-auto" value={locale} onChange={set('locale')} disabled={pending}><option value="fr">Français</option><option value="en">English</option></select>
      </label>
      <label className="flex items-center gap-2 text-sm">{t('search.currency')}
        <select className="input min-h-11 w-auto" value={currency} onChange={set('currency')} disabled={pending}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
      </label>
    </div>
  )
}
