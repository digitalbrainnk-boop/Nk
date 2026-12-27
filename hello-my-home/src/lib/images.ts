import 'server-only'
import sharp from 'sharp'

const LIMITS = { limitInputPixels: 50_000_000, failOn: 'error' as const }

/**
 * Décode puis RÉ-ENCODE l'image. sharp n'écrit aucune métadonnée par défaut :
 * EXIF, GPS, XMP et tout code caché dans le fichier d'origine disparaissent.
 */
export async function cleanImage(input: Buffer, maxSize: number, quality = 76) {
  const { data, info } = await sharp(input, LIMITS)
    .rotate() // applique l'orientation avant de perdre l'EXIF
    .resize(maxSize, maxSize, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

export const cleanAvatar = (input: Buffer) =>
  sharp(input, LIMITS).rotate().resize(320, 320, { fit: 'cover', position: 'attention' }).webp({ quality: 80 }).toBuffer()

/** Empreinte visuelle (dHash 64 bits) : deux copies d'une même photo ont des empreintes proches. */
export async function perceptualHash(input: Buffer) {
  const px = await sharp(input, LIMITS).rotate().greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer()
  let bits = ''
  // Écart minimal de 3 niveaux : dans une zone unie, le bruit de compression ne doit pas compter.
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += px[y * 9 + x]! > px[y * 9 + x + 1]! + 2 ? '1' : '0'
  return bits
}
export const isPdf = (b: Buffer) => b.subarray(0, 5).toString('latin1') === '%PDF-'
