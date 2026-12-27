import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { env } from '@/lib/env'
import { SESSION_COOKIE } from '@/lib/supabase/cookies'

export async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID())
  const supabase = new URL(env.supabaseUrl)
  const tiles = new URL(env.tileUrl.replace(/\{\w+\}/g, 'x')).host.replace(/^x\./, '*.')
  const dev = process.env.NODE_ENV === 'development'
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'", // styles en ligne posés par React et Leaflet
    `img-src 'self' blob: data: ${supabase.origin} https://${tiles}`,
    `media-src 'self' blob: ${supabase.origin}`,
    "font-src 'self'",
    `connect-src 'self' ${supabase.origin}${dev ? ' ws:' : ''}`,
    "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    ...(supabase.protocol === 'https:' ? ['upgrade-insecure-requests'] : []),
  ].join('; ')

  request.headers.set('x-nonce', nonce)
  request.headers.set('Content-Security-Policy', csp) // Next.js y lit le nonce pour ses propres scripts
  let response = NextResponse.next({ request })

  // Rafraîchit la session avant que les pages ne la lisent.
  const db = createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const c of list) request.cookies.set(c.name, c.value)
        response = NextResponse.next({ request })
        for (const c of list) response.cookies.set(c.name, c.value, c.options)
      },
    },
  })
  await db.auth.getClaims()

  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|sw.js|offline|icons/|favicon.ico|manifest.webmanifest).*)'],
}
