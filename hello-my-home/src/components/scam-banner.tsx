import { ShieldAlert } from 'lucide-react'
import type { T } from '@/lib/i18n'

export function ScamBanner({ t, text }: { t: T; text?: string }) {
  return (
    <p className="bg-sun-pale flex items-start gap-3 rounded-2xl p-4 text-[15px] leading-snug font-medium">
      <ShieldAlert className="mt-0.5 shrink-0" size={22} aria-hidden />
      {text ?? t('scam.banner')}
    </p>
  )
}
