import { env } from './env'

const base = `${env.supabaseUrl}/storage/v1/object/public`
/** Chaque photo existe en deux tailles : « x.webp » (1600 px) et « x_sm.webp » (640 px). */
export const photoUrl = (path: string, small = false) =>
  `${base}/listing-photos/${small ? path.replace(/\.webp$/, '_sm.webp') : path}`
export const avatarUrl = (path: string | null | undefined) => (path ? `${base}/avatars/${path}` : null)
