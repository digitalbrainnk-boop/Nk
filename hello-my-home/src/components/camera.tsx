'use client'
import { Camera as CameraIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '@/lib/i18n/client'
import { Dialog } from './dialog'

/** Photo prise dans l'application, sans passer par la galerie : décourage les images volées. */
export function Camera({ open, title, onClose, onShot }: { open: boolean; title: string; onClose: () => void; onShot: (b: Blob) => void }) {
  const { t } = useApp()
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'wait' | 'ready' | 'error'>('wait')
  useEffect(() => {
    if (!open) return
    let stream: MediaStream | undefined, dead = false
    setState('wait')
    Promise.resolve().then(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } }))
      .then((s) => {
        if (dead) return s.getTracks().forEach((k) => k.stop())
        stream = s
        if (video.current) video.current.srcObject = s
      }).catch(() => !dead && setState('error'))
    return () => { dead = true; stream?.getTracks().forEach((k) => k.stop()) }
  }, [open])
  function shoot() {
    const v = video.current
    if (!v?.videoWidth) return
    const c = document.createElement('canvas')
    c.width = v.videoWidth
    c.height = v.videoHeight
    c.getContext('2d')!.drawImage(v, 0, 0)
    c.toBlob((b) => { if (b) { onShot(b); onClose() } }, 'image/jpeg', 0.88)
  }
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      {state === 'error' ? <p role="alert">{t('publish.no_camera')}</p> : (
        <>
          <video ref={video} onLoadedData={() => setState('ready')} autoPlay playsInline muted className="bg-ink aspect-[3/4] w-full rounded-2xl object-cover" />
          <button type="button" className="btn-main mt-4 w-full" onClick={shoot} disabled={state !== 'ready'}><CameraIcon size={20} aria-hidden /> {t('publish.capture')}</button>
        </>
      )}
    </Dialog>
  )
}
