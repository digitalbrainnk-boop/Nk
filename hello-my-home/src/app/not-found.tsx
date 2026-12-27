import Link from 'next/link'
import { getI18n } from '@/lib/i18n/server'
export default async function NotFound() {
  const { t } = await getI18n()
  return <div className="page-narrow py-16 text-center"><h1>{t('notfound.title')}</h1><p className="text-soft mt-2 mb-6">{t('notfound.hint')}</p><Link href="/" className="btn-leaf">{t('common.back_home')}</Link></div>
}
