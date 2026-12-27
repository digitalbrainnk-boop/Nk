'use client'
import { useEffect, useState } from 'react'

const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
/** Valeur rendue en ISO (UTC) : la conversion depuis l'heure locale se fait sur le téléphone. */
export function DateTimeInput({ onValue, ...props }: { onValue: (iso: string | null) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  const [range, setRange] = useState<{ min: string; max: string }>()
  useEffect(() => setRange({ min: local(new Date(Date.now() + 65 * 60000)), max: local(new Date(Date.now() + 89 * 864e5)) }), [])
  return <input type="datetime-local" className="input" required {...range} {...props} onChange={(e) => { const d = new Date(e.target.value); onValue(isNaN(+d) ? null : d.toISOString()) }} />
}
