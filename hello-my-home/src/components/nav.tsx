'use client'
import { Bell, CalendarCheck, CirclePlus, Heart, MessageCircle, Search, ShieldCheck, UserRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useApp } from '@/lib/i18n/client'

const MAIN = [
  { href: '/', icon: Search, key: 'nav.search' }, { href: '/favorites', icon: Heart, key: 'nav.saved' },
  { href: '/visits', icon: CalendarCheck, key: 'nav.visits' }, { href: '/publish', icon: CirclePlus, key: 'nav.publish' },
] as const
const isActive = (path: string, href: string) => (href === '/' ? path === '/' || path.startsWith('/search') || path.startsWith('/listings') : path.startsWith(href))

function IconLink({ href, label, count, children }: { href: string; label: string; count?: number; children: React.ReactNode }) {
  return (
    <Link href={href} aria-label={count ? `${label} (${count})` : label} title={label} className="hover:bg-leaf-pale relative grid size-11 place-items-center rounded-full">
      {children}
      {!!count && <span aria-hidden className="bg-alarm absolute top-1 right-0.5 min-w-5 rounded-full px-1 text-center text-xs leading-5 font-bold text-white">{count > 9 ? '9+' : count}</span>}
    </Link>
  )
}
export function Header({ staff, messages, alerts }: { staff: boolean; messages: number; alerts: number }) {
  const { t, loggedIn } = useApp()
  const path = usePathname()
  return (
    <header className="border-line sticky top-0 z-20 border-b bg-white">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-1 px-4">
        <Link href="/" className="font-display text-leaf mr-auto flex items-center gap-2 text-lg font-extrabold">
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 11 12 2.5 22 11v10.5H2z" fill="currentColor" /><path d="M9.5 21.5V14a2.5 2.5 0 0 1 5 0v7.5z" fill="var(--color-sun)" /></svg>
          Hello my Home
        </Link>
        <nav aria-label={t('nav.search')} className="mr-2 hidden gap-1 md:flex">
          {MAIN.map((m) => <Link key={m.href} href={m.href} aria-current={isActive(path, m.href) ? 'page' : undefined} className="aria-[current]:text-leaf hover:bg-paper flex min-h-11 items-center rounded-lg px-3 text-[15px] aria-[current]:font-bold">{t(m.key)}</Link>)}
        </nav>
        {staff && <IconLink href="/admin" label={t('nav.admin')}><ShieldCheck size={22} aria-hidden /></IconLink>}
        {loggedIn ? (
          <>
            <IconLink href="/messages" label={t('nav.messages')} count={messages}><MessageCircle size={22} aria-hidden /></IconLink>
            <IconLink href="/alerts" label={t('nav.alerts')} count={alerts}><Bell size={22} aria-hidden /></IconLink>
            <IconLink href="/profile" label={t('nav.profile')}><UserRound size={22} aria-hidden /></IconLink>
          </>
        ) : <Link href={`/login?next=${encodeURIComponent(path === '/login' ? '/' : path)}`} className="btn-line btn-small">{t('nav.login')}</Link>}
      </div>
    </header>
  )
}
export function BottomNav() {
  const { t } = useApp()
  const path = usePathname()
  // Sur une fiche ou une conversation, le bas de l'écran est réservé à l'action principale.
  if (/^\/(listings|messages)\/[^/]+/.test(path)) return null
  return (
    <>
      <div className="h-20 md:hidden" />
      <nav aria-label={t('nav.search')} className="border-line fixed inset-x-0 bottom-0 z-20 border-t bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {MAIN.map(({ href, icon: Icon, key }) => {
            const on = isActive(path, href)
            return (
              <li key={href}>
                <Link href={href} aria-current={on ? 'page' : undefined} className={`flex h-16 flex-col items-center justify-center gap-1 text-xs ${on ? 'text-leaf font-bold' : 'text-soft'}`}>
                  <span className={`grid h-7 w-14 place-items-center rounded-full ${on ? 'bg-leaf-pale' : ''}`}><Icon size={22} aria-hidden /></span>{t(key)}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
