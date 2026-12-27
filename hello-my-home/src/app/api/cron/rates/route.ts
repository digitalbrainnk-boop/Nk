import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { CURRENCIES } from '@/lib/money'
import { getAdminDb } from '@/lib/supabase/admin'

const PEGGED: Record<string, number> = { EUR: 1, XOF: 655.957, XAF: 655.957 } // parité officielle fixe

/** Appelé chaque jour par Vercel Cron (vercel.json), qui envoie CRON_SECRET. */
export async function GET(request: NextRequest) {
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ''}`)
  const got = Buffer.from(request.headers.get('authorization') ?? '')
  if (!process.env.CRON_SECRET || got.length !== expected.length || !timingSafeEqual(got, expected)) return new NextResponse(null, { status: 404 })

  const res = await fetch('https://open.er-api.com/v6/latest/EUR', { signal: AbortSignal.timeout(10_000), cache: 'no-store' })
  const body = z.object({ result: z.literal('success'), rates: z.record(z.string(), z.number().positive()) }).safeParse(await res.json())
  if (!body.success) return NextResponse.json({ ok: false }, { status: 502 }) // on garde les anciens taux
  const updated_at = new Date().toISOString()
  const rows = CURRENCIES.flatMap((currency) => {
    const per_eur = PEGGED[currency] ?? body.data.rates[currency]
    return per_eur ? [{ currency, per_eur, updated_at }] : []
  })
  const { error } = await getAdminDb().from('exchange_rates').upsert(rows)
  return NextResponse.json({ ok: !error, updated: rows.length }, { status: error ? 500 : 200 })
}
