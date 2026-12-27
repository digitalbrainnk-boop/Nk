import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/login-form'
import { flags } from '@/lib/flags'
import { getI18n } from '@/lib/i18n/server'
import { getAccount, safeNext } from '@/lib/session'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('login.title') } }
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const q = await searchParams
  const next = safeNext(q.next)
  if (await getAccount()) redirect(next)
  const { t } = await getI18n()
  return <div className="page-narrow max-w-md"><h1 className="mb-4">{t('login.title')}</h1><LoginForm next={next} phoneLogin={flags.phoneLogin} failed={!!q.error} /></div>
}
