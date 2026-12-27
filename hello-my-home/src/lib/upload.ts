'use client'
import type { Photo } from './types'

/** Réduit la photo sur le téléphone (économie de données). Le serveur la nettoie de nouveau ensuite. */
export async function compress(file: Blob, max = 1800): Promise<Blob> {
  try {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const k = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * k)
    canvas.height = Math.round(img.height * k)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    img.close()
    return await new Promise((ok) => canvas.toBlob((b) => ok(b ?? file), 'image/jpeg', 0.82))
  } catch {
    return file // format inconnu du navigateur : le serveur tranchera
  }
}
type Fields = Record<string, string | Blob>
export async function upload(fields: Fields): Promise<{ ok: true; photo?: Photo; path?: string } | { ok: false; error: string }> {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  const res = await fetch('/api/upload', { method: 'POST', body: form })
  return res.json().catch(() => ({ ok: false, error: res.status === 413 ? 'BAD_FILE' : 'GENERIC' }))
}
