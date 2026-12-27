import { NextResponse, type NextRequest } from 'next/server'
import { env } from '@/lib/env'
import { safeNext } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'

/** Lien reçu par email (même navigateur que la demande, grâce à PKCE). */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const next = safeNext(request.nextUrl.searchParams.get('next'))
  if (code && !(await (await getDb()).auth.exchangeCodeForSession(code)).error) return NextResponse.redirect(new URL(next, env.siteUrl))
  return NextResponse.redirect(new URL(`/login?error=1&next=${encodeURIComponent(next)}`, env.siteUrl))
}
