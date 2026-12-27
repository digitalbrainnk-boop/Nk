import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { BottomNav, Header } from '@/components/nav'
import { Preferences } from '@/components/preferences'
import { ServiceWorker } from '@/components/service-worker'
import { getRates } from '@/lib/data'
import { env } from '@/lib/env'
import { AppProvider } from '@/lib/i18n/client'
import { getCurrency, getI18n } from '@/lib/i18n/server'
import { getAccount, isStaff } from '@/lib/session'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return {
    metadataBase: new URL(env.siteUrl), title: { default: `Hello my Home · ${t('app.tagline')}`, template: '%s · Hello my Home' }, description: t('app.description'),
    applicationName: 'Hello my Home', appleWebApp: { capable: true, title: 'Hello my Home' }, icons: { icon: '/icons/icon.svg', apple: '/icons/apple.png' },
    formatDetection: { telephone: false },
  }
}
export const viewport: Viewport = { themeColor: '#0b5d43', width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [{ locale, dict, t }, currency, rates, account] = await Promise.all([getI18n(), getCurrency(), getRates(), getAccount()])
  return (
    <html lang={locale}>
      <body className="flex min-h-dvh flex-col">
        <AppProvider locale={locale} dict={dict} currency={currency} rates={rates} loggedIn={!!account}>
          <a href="#main" className="btn-leaf sr-only z-30 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">{t('nav.skip')}</a>
          <Header staff={isStaff(account)} messages={account?.unread_messages ?? 0} alerts={account?.unread_notifications ?? 0} />
          <main id="main" className="flex-1">
            {account?.is_suspended && <p className="bg-alarm-pale text-alarm p-4 text-center font-semibold">{t('profile.suspended')}</p>}
            {children}
          </main>
          <footer className="border-line mt-8 border-t"><div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-6"><p className="text-soft text-sm">Hello my Home</p><Preferences /></div></footer>
          <BottomNav />
          <ServiceWorker />
        </AppProvider>
      </body>
    </html>
  )
}
