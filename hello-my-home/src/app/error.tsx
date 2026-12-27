'use client'
import { useApp } from '@/lib/i18n/client'
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useApp()
  return <div className="page-narrow py-16 text-center"><h1>{t('error.title')}</h1><p className="text-soft mt-2 mb-6">{t('err.GENERIC')}</p><button className="btn-leaf" onClick={reset}>{t('error.retry')}</button></div>
}
