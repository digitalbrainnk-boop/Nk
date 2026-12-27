'use client'
import { cloneElement, useId, type ReactElement, type ReactNode } from 'react'

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string | null; children: ReactElement<Record<string, unknown>>; className?: string }) {
  const id = useId()
  const described = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {cloneElement(children, { id, 'aria-describedby': described, 'aria-invalid': error ? true : undefined })}
      {hint && <p id={`${id}-h`} className="hint">{hint}</p>}
      {error && <p id={`${id}-e`} className="text-alarm mt-1.5 text-sm font-medium">{error}</p>}
    </div>
  )
}
export function ErrorNote({ children }: { children?: ReactNode }) {
  return <div role="alert">{children && <p className="bg-alarm-pale text-alarm rounded-xl p-3 text-sm font-medium">{children}</p>}</div>
}
/** Choix visibles d'un coup d'œil, plus simples au pouce qu'une liste déroulante. */
export function Choices<V extends string>({ label, value, options, onChange }: { label: string; value: V | null; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  const name = useId()
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="border-line has-checked:border-leaf has-checked:bg-leaf-pale has-focus-visible:outline-sun flex min-h-11 items-center rounded-xl border bg-white px-3.5 text-[15px] has-checked:font-semibold has-focus-visible:outline-3">
            <input type="radio" name={name} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
export function Check({ label, ...props }: { label: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-[15px]">
      <input type="checkbox" className="accent-leaf size-5 shrink-0" {...props} />
      {label}
    </label>
  )
}
