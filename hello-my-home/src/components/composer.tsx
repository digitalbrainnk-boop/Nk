'use client'
import { SendHorizontal, TriangleAlert } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { sendMessage } from '@/actions/exchange'
import { looksLikePaymentRequest } from '@/lib/scam'
import { ErrorNote } from './form'
import { useAction } from './use-action'

export function Composer({ listing, tenant }: { listing: string; tenant: string }) {
  const { act, pending, error, t } = useAction()
  const [body, setBody] = useState('')
  const risky = looksLikePaymentRequest(body)
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (body.trim()) act(() => sendMessage({ listing, tenant, body }), () => setBody('')) }}>
      <ErrorNote>{error}</ErrorNote>
      {risky && <p role="status" className="bg-sun-pale flex gap-2 rounded-xl p-3 text-sm"><TriangleAlert size={18} className="shrink-0" aria-hidden /> {t('messages.flag_out')}</p>}
      <div className="flex items-end gap-2">
        <textarea className="input max-h-40 [field-sizing:content]" rows={1} maxLength={2000} aria-label={t('messages.write')} placeholder={t('messages.write')} value={body} onChange={(e) => setBody(e.target.value)} />
        <button className="btn-leaf shrink-0 px-4" aria-label={t('messages.send')} disabled={pending || !body.trim()}><SendHorizontal size={20} aria-hidden /></button>
      </div>
    </form>
  )
}
/** Descend au dernier message et vérifie les nouveaux toutes les 8 s tant que l'écran est visible. */
export function ThreadRefresh({ count }: { count: number }) {
  const router = useRouter()
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [count])
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') router.refresh() }, 8000)
    return () => clearInterval(id)
  }, [router])
  return <div ref={end} className="scroll-mb-40" />
}
