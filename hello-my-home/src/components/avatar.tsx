import { avatarUrl } from '@/lib/storage'

export function Avatar({ path, name, size = 48 }: { path: string | null; name: string; size?: number }) {
  const url = avatarUrl(path)
  return url ? <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span aria-hidden className="bg-leaf-pale text-leaf font-display grid shrink-0 place-items-center rounded-full font-bold" style={{ width: size, height: size, fontSize: size * 0.4 }}>{(name || '?').slice(0, 1).toUpperCase()}</span>
}
