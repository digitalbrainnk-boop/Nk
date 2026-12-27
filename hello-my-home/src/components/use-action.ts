'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { errorText } from '@/lib/i18n'
import { useApp } from '@/lib/i18n/client'
import type { Result } from '@/lib/types'

/** Appelle une action serveur ; gère l'attente, l'erreur traduite et le renvoi vers la connexion. */
export function useAction() {
  const { t } = useApp()
  const router = useRouter()
  const path = usePathname()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  function act<R extends object>(call: () => Promise<Result<R>>, done?: (r: R) => void) {
    setError(null)
    start(async () => {
      const r = await call().catch((): Result<R> => ({ ok: false, error: navigator.onLine ? 'GENERIC' : 'OFFLINE' }))
      if (r.ok) done?.(r as R)
      else if (r.error === 'LOGIN') router.push(`/login?next=${encodeURIComponent(path)}`)
      else setError(errorText(t, r.error))
    })
  }
  return { act, pending, error, setError, router, t }
}
