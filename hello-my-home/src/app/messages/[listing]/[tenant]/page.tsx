import { TriangleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Avatar } from '@/components/avatar'
import { Composer, ThreadRefresh } from '@/components/composer'
import { LocalTime } from '@/components/local-time'
import { ReportButton } from '@/components/report-button'
import { getListing, getProfiles } from '@/lib/data'
import { getI18n } from '@/lib/i18n/server'
import { uuid } from '@/lib/schemas'
import { requireAccount } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('messages.title') } }
export default async function ThreadPage({ params }: { params: Promise<{ listing: string; tenant: string }> }) {
  const { listing: lid, tenant } = await params
  if (!uuid.safeParse(lid).success || !uuid.safeParse(tenant).success) notFound()
  const me = await requireAccount(`/messages/${lid}/${tenant}`)
  const [listing, db] = await Promise.all([getListing(lid), getDb()])
  if (!listing || ![listing.owner_id, tenant].includes(me.id) || tenant === listing.owner_id) notFound()
  const asTenant = me.id === tenant
  const [{ t }, { data }, people] = await Promise.all([
    getI18n(), db.from('messages').select('id, sender_id, body, flagged, contact_masked, created_at').eq('listing_id', lid).eq('tenant_id', tenant).order('created_at', { ascending: false }).limit(200),
    getProfiles([asTenant ? listing.owner_id : tenant]),
  ])
  const messages = (data ?? []).reverse()
  await db.rpc('mark_thread_read', { p_listing: lid, p_tenant: tenant })
  const other = [...people.values()][0]
  const name = other?.display_name || t('messages.deleted')
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col">
      <div className="border-line sticky top-16 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
        <Avatar path={other?.avatar_path ?? null} name={name} size={44} />
        <div className="min-w-0"><h1 className="text-lg">{name}</h1><Link href={`/listings/${lid}`} className="link block truncate text-sm">{listing.title}</Link></div>
      </div>
      <div className="min-h-[45dvh] space-y-3 px-4 py-4">
        {!messages.length && <p className="text-soft py-10 text-center">{t('messages.start')}</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me.id
          return (
            <div key={m.id} className={mine ? 'pl-12' : 'pr-12'}>
              <div className={`w-fit max-w-full rounded-2xl px-4 py-2.5 ${mine ? 'bg-leaf-pale ml-auto' : 'card'}`}>
                <p className="[overflow-wrap:anywhere] whitespace-pre-line">{m.body}</p>
                <p className="text-soft mt-1 text-xs"><LocalTime iso={m.created_at} /></p>
              </div>
              {m.contact_masked && <p className="hint">{t('messages.masked')}</p>}
              {m.flagged && !mine && (
                <div role="alert" className="bg-alarm-pale text-alarm mt-2 rounded-2xl p-4">
                  <p className="flex gap-2 font-semibold"><TriangleAlert size={20} className="shrink-0" aria-hidden /> {t('messages.flag_in')}</p>
                  {asTenant && <ReportButton listing={lid} />}
                </div>
              )}
            </div>
          )
        })}
        <ThreadRefresh count={messages.length} />
      </div>
      <div className="border-line sticky bottom-0 border-t bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Composer listing={lid} tenant={tenant} />
        {asTenant && <ReportButton listing={lid} />}
      </div>
    </div>
  )
}
