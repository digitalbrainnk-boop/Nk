'use client'
import { ChevronLeft, ChevronRight, ImageOff, Maximize2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatDate, type MessageKey } from '@/lib/i18n'
import { useApp } from '@/lib/i18n/client'
import { photoUrl } from '@/lib/storage'
import type { Photo } from '@/lib/types'

export function Gallery({ photos, title }: { photos: Photo[]; title: string }) {
  const { t, locale } = useApp()
  const [index, setIndex] = useState(0)
  const strip = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const go = (i: number) => {
    const next = Math.min(photos.length - 1, Math.max(0, i))
    setIndex(next)
    const el = strip.current
    el?.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' })
  }
  useEffect(() => {
    const el = strip.current
    if (!el) return
    const onScroll = () => setIndex(Math.round(el.scrollLeft / el.clientWidth))
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const current = photos[index]
  if (!current) return <div className="bg-leaf-pale text-soft grid aspect-[4/3] place-items-center sm:rounded-2xl"><span className="flex gap-2"><ImageOff aria-hidden /> {t('gallery.none')}</span></div>
  const name = (p: Photo) => t(`photo.${p.category}` as MessageKey)
  const arrow = 'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/95 shadow disabled:hidden'
  return (
    <section aria-label={title}>
      <div className="relative overflow-hidden sm:rounded-2xl">
        <div ref={strip} className="flex aspect-[4/3] snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto sm:aspect-[16/10]">
          {photos.map((p, i) => (
            <img key={p.id} src={photoUrl(p.path, false)} srcSet={`${photoUrl(p.path, true)} 640w, ${photoUrl(p.path)} ${p.width}w`} sizes="(min-width: 1024px) 640px, 100vw"
              alt={`${name(p)} (${i + 1}/${photos.length})`} loading={i ? 'lazy' : 'eager'} decoding="async" className="bg-leaf-pale size-full shrink-0 snap-center object-cover" />
          ))}
        </div>
        <button type="button" className={`${arrow} left-3 max-sm:hidden`} onClick={() => go(index - 1)} disabled={!index} aria-label={t('gallery.prev')}><ChevronLeft aria-hidden /></button>
        <button type="button" className={`${arrow} right-3 max-sm:hidden`} onClick={() => go(index + 1)} disabled={index >= photos.length - 1} aria-label={t('gallery.next')}><ChevronRight aria-hidden /></button>
        <p className="absolute bottom-3 left-3 rounded-lg bg-black/70 px-2.5 py-1 text-sm font-medium text-white">{name(current)} · {index + 1}/{photos.length}</p>
        <button type="button" onClick={() => dialog.current?.showModal()} aria-label={t('gallery.open')} className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-black/70 text-white"><Maximize2 size={20} aria-hidden /></button>
      </div>
      <ul className="mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:px-0">
        {photos.map((p, i) => (
          <li key={p.id} className="shrink-0">
            <button type="button" onClick={() => go(i)} aria-current={i === index} className={`min-h-11 rounded-lg px-3 text-sm ${i === index ? 'bg-leaf font-semibold text-white' : 'border-line border bg-white'}`}>{name(p)}</button>
          </li>
        ))}
      </ul>

      <dialog ref={dialog} aria-label={title} className="h-dvh max-h-none w-dvw max-w-none bg-black text-white"
        onKeyDown={(e) => { if (e.key === 'ArrowRight') go(index + 1); if (e.key === 'ArrowLeft') go(index - 1) }}>
        <img src={photoUrl(current.path)} alt={name(current)} className="absolute inset-0 size-full object-contain" />
        <button type="button" onClick={() => dialog.current?.close()} aria-label={t('gallery.close')} className="absolute top-3 right-3 grid size-12 place-items-center rounded-full bg-black/60"><X aria-hidden /></button>
        <button type="button" onClick={() => go(index - 1)} disabled={!index} aria-label={t('gallery.prev')} className={`${arrow} text-ink left-3`}><ChevronLeft aria-hidden /></button>
        <button type="button" onClick={() => go(index + 1)} disabled={index >= photos.length - 1} aria-label={t('gallery.next')} className={`${arrow} text-ink right-3`}><ChevronRight aria-hidden /></button>
        <p className="absolute inset-x-0 bottom-0 bg-black/60 p-4 text-center text-sm">{name(current)} · {index + 1}/{photos.length} · {t('listing.photo_date', { date: formatDate(current.created_at, locale) })}</p>
      </dialog>
    </section>
  )
}
