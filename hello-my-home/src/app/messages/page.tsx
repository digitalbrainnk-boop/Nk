import { TriangleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Avatar } from '@/components/avatar'
import { getProfiles } from '@/lib/data'
import { daysAgo } from '@/lib/i18n'
import { getI18n } from '@/lib/i18n/server'
import { requireAccount } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('messages.title') } }
export default async function MessagesPage() {
  const me = await requireAccount('/messages')
  const { t, locale } = await getI18n()
  const { data } = await (await getDb()).rpc('my_threads')
  const threads = data ?? []
  const people = await getProfiles(threads.map((x) => (x.tenant_id === me.id ? x.owner_id : x.tenant_id)))
  return (
    <div className="page-narrow">
      <h1 className="mb-5">{t('messages.title')}</h1>
      {!threads.length && <div className="card p-6 text-center"><h2>{t('messages.empty')}</h2><p className="text-soft mt-1 mb-4">{t('messages.empty_hint')}</p><Link href="/search" className="btn-leaf">{t('visits.find')}</Link></div>}
      {threads.length > 0 && (
        <ul className="card divide-line divide-y">
          {threads.map((x) => {
            const p = people.get(x.tenant_id === me.id ? x.owner_id : x.tenant_id)
            const name = p?.display_name || t('messages.deleted')
            return (
              <li key={x.listing_id + x.tenant_id} className="hover:bg-paper relative flex items-center gap-3 p-4">
                <Avatar path={p?.avatar_path ?? null} name={name} />
                <div className="min-w-0 flex-1">
                  <Link href={`/messages/${x.listing_id}/${x.tenant_id}`} className="font-semibold after:absolute after:inset-0">{name}</Link>
                  <p className="text-soft truncate text-sm">{x.title}</p>
                  <p className={`truncate ${x.unread ? 'font-semibold' : ''}`}>{x.flagged && <TriangleAlert size={16} className="text-alarm mr-1 inline" aria-hidden />}{x.last_body}</p>
                </div>
                <div className="shrink-0 text-right"><p className="text-soft text-sm">{daysAgo(x.last_at, locale)}</p>{x.unread > 0 && <span className="bg-alarm inline-block min-w-6 rounded-full px-1.5 text-center text-sm font-bold text-white">{x.unread}</span>}</div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
