'use client'
import { useState } from 'react'
import type { MessageKey } from '@/lib/i18n'
import { useApp } from '@/lib/i18n/client'
import { convert, COST_KEYS, CURRENCIES, formatMoney, moveInTotal, roundApprox, type Costs } from '@/lib/money'

/** Budget d'entrée ligne à ligne. La conversion est indicative ; l'original reste toujours visible. */
export function BudgetCalculator({ costs, currency, convertible = true }: { costs: Costs; currency: string; convertible?: boolean }) {
  const { t, locale, rates, currency: preferred } = useApp()
  const [shown, setShown] = useState<string>(convertible ? preferred : currency)
  const show = (n: number) => {
    const c = convert(n, currency, shown, rates)
    return shown === currency || c == null ? formatMoney(n, currency, locale) : `≈ ${formatMoney(roundApprox(c), shown, locale)}`
  }
  const months = (n: number) => {
    const m = Math.round((n / costs.monthly_rent) * 10) / 10
    return m >= 1 ? t('cost.months', { n: new Intl.NumberFormat(locale).format(m) }) : null
  }
  return (
    <div className="card p-4 sm:p-5">
      <dl className="money space-y-2.5">
        {COST_KEYS.map((k) => (
          <div key={k} className="flex items-baseline justify-between gap-4">
            <dt>{t(`cost.${k}` as MessageKey)}{(k === 'deposit' || k === 'advance') && months(costs[k]) && <span className="text-soft block text-sm">{months(costs[k])}</span>}</dt>
            <dd className={costs[k] ? 'font-medium' : 'text-soft'}>{show(costs[k])}</dd>
          </div>
        ))}
        <div className="border-ink font-display flex items-baseline justify-between gap-4 border-t-2 pt-3 text-xl font-bold">
          <dt>{t('cost.total')}</dt><dd>{show(moveInTotal(costs))}</dd>
        </div>
      </dl>
      <p className="hint">{t('cost.refundable')}</p>
      {convertible && (
        <>
          <label className="mt-3 flex items-center gap-3 text-sm">{t('cost.show_in')}
            <select className="input min-h-11 w-auto" value={shown} onChange={(e) => setShown(e.target.value)}>
              {[currency, ...CURRENCIES.filter((c) => c !== currency)].map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          {shown !== currency && <p className="hint">{t('cost.approx', { currency })}</p>}
        </>
      )}
    </div>
  )
}
