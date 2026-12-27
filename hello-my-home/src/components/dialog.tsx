'use client'
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useApp } from '@/lib/i18n/client'

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { t } = useApp()
  useEffect(() => {
    if (open) ref.current?.showModal()
    else ref.current?.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} aria-label={title}
      className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-3xl bg-white p-5 max-sm:mb-3">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2>{title}</h2>
        <button type="button" onClick={onClose} aria-label={t('common.close')} className="hover:bg-paper -mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full"><X aria-hidden /></button>
      </div>
      {open && children}
    </dialog>
  )
}
