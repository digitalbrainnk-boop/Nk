'use client'
import { Heart } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toggleSaved } from '@/actions/listings'
import { useApp } from '@/lib/i18n/client'
import { readSaved, writeSaved, type SavedCard } from '@/lib/saved'

/** Favori enregistré sur le téléphone (donc lisible hors ligne), et dans le compte si connecté. */
export function SaveButton({ card, label = false }: { card: SavedCard; label?: boolean }) {
  const { t, loggedIn } = useApp()
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    const sync = () => setSaved(readSaved().some((c) => c.id === card.id))
    sync()
    window.addEventListener('hmh-saved', sync)
    return () => window.removeEventListener('hmh-saved', sync)
  }, [card.id])

  function toggle() {
    const next = !saved
    writeSaved(next ? [card, ...readSaved().filter((c) => c.id !== card.id)] : readSaved().filter((c) => c.id !== card.id))
    if (loggedIn) void toggleSaved(card.id, next).catch(() => {})
  }
  const text = t(saved ? 'listing.saved' : 'listing.save')
  return (
    <button type="button" onClick={toggle} aria-pressed={saved} aria-label={label ? undefined : text}
      className={label ? 'btn-line btn-small' : 'grid size-11 place-items-center rounded-full bg-white/95 shadow-sm'}>
      <Heart size={20} aria-hidden className={saved ? 'fill-alarm text-alarm' : ''} />
      {label && text}
    </button>
  )
}
