'use client'
import { createContext, use, useMemo, type ReactNode } from 'react'
import type { Currency, Rates } from '../money'
import { translator, type Locale, type MessageKey, type T } from './index'

type Ctx = { locale: Locale; t: T; currency: Currency; rates: Rates; loggedIn: boolean }
const Context = createContext<Ctx | null>(null)

export function AppProvider(p: { locale: Locale; dict: Record<MessageKey, string>; currency: Currency; rates: Rates; loggedIn: boolean; children: ReactNode }) {
  const value = useMemo(() => ({ locale: p.locale, t: translator(p.dict), currency: p.currency, rates: p.rates, loggedIn: p.loggedIn }), [p.locale, p.dict, p.currency, p.rates, p.loggedIn])
  return <Context value={value}>{p.children}</Context>
}
export function useApp() {
  const ctx = use(Context)
  if (!ctx) throw new Error('AppProvider manquant')
  return ctx
}
