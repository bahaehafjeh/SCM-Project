import { ArrowDown, ArrowLeft, ArrowUp, ChevronLeft, CircleDollarSign, Weight } from 'lucide-react'
import type { CalcBasis, CountrySummary, TradeFlow } from '../../data/tradeFlows'
import { fa } from '../routes/format'
import { formatShare, formatUsd, formatWeight, shareColor } from './trendsFormat'

export function TrendsSideCard({
  countries,
  selected,
  flow,
  basis,
  totalValueUsd,
  totalWeightTonnes,
  onSelect,
  onOpenPerformance,
}: {
  countries: CountrySummary[]
  selected: CountrySummary | null
  flow: TradeFlow
  basis: CalcBasis
  totalValueUsd: number
  totalWeightTonnes: number
  onSelect: (iso3: string | null) => void
  onOpenPerformance: (iso3: string) => void
}) {
  const flowLabel = flow === 'import' ? 'واردات' : 'صادرات'

  if (selected) {
    const usd = formatUsd(selected.totalValueUsd)
    const wt = formatWeight(selected.totalWeightTonnes)
    const yoy = selected.yoyGrowthPct

    return (
      <aside className="trends-sidecard" aria-label={`جزئیات ${selected.nameFa}`}>
        <nav className="trends-crumbs" aria-label="مسیر">
          <button type="button" className="trends-crumbs__link" onClick={() => onSelect(null)}>
            همه کشورها
          </button>
          <ChevronLeft size={13} aria-hidden="true" />
          <span aria-current="page">{selected.nameFa}</span>
        </nav>

        <div className="trends-sidecard__head">
          <div>
            <span className="trends-rank-tag">
              رتبه {fa(selected.rank)} در {flowLabel}
            </span>
            <h3 className="trends-country-title">{selected.nameFa}</h3>
          </div>
          {yoy !== null && (
            <div className="trends-yoy-wrap">
              <span
                className={`trends-yoy-pill ${yoy >= 0 ? 'is-up' : 'is-down'}`}
                title="تغییر نسبت به سه‌ماهه قبل"
                aria-label={`تغییر نسبت به سه‌ماهه قبل ${yoy >= 0 ? 'افزایش' : 'کاهش'} ${Math.abs(yoy).toLocaleString('fa-IR')} درصد`}
              >
                {yoy >= 0 ? <ArrowUp size={12} strokeWidth={2.3} aria-hidden="true" /> : <ArrowDown size={12} strokeWidth={2.3} aria-hidden="true" />}
                <span dir="ltr">{Math.abs(yoy).toLocaleString('fa-IR')}٪</span>
              </span>
              <span className="trends-yoy-note">نسبت به سه‌ماهه قبل</span>
            </div>
          )}
        </div>

        <div className="trends-share-row">
          <span className="trends-share-row__label">سهم از {flowLabel}</span>
          <strong className="trends-share-row__val">{formatShare(selected.sharePct)}</strong>
        </div>

        <div className="trends-kpi-pair">
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">
              <CircleDollarSign size={13} strokeWidth={2} aria-hidden="true" />
              <span>ارزش</span>
            </span>
            <strong className="trends-kpi-tile__val">{usd.value}</strong>
            <span className="trends-kpi-tile__unit">{usd.unit}</span>
          </div>
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">
              <Weight size={13} strokeWidth={2} aria-hidden="true" />
              <span>وزن</span>
            </span>
            <strong className="trends-kpi-tile__val">{wt.value}</strong>
            <span className="trends-kpi-tile__unit">{wt.unit}</span>
          </div>
        </div>

        <button type="button" className="trends-perf-cta" onClick={() => onOpenPerformance(selected.iso3)}>
          <span>عملکرد تجارت {selected.nameFa}</span>
          <ArrowLeft size={15} aria-hidden="true" />
        </button>
      </aside>
    )
  }

  const top10 = countries.slice(0, 10)
  const top10Share = top10.reduce((s, c) => s + c.sharePct, 0)
  const otherShare = Math.max(0, 100 - top10Share)
  const hasOther = otherShare > 0.05 && (countries.length > 10 || top10Share < 99.9)
  const maxShare = Math.max(top10[0]?.sharePct || 1, hasOther ? otherShare : 0)

  const totalFormatted = basis === 'value' ? formatUsd(totalValueUsd) : formatWeight(totalWeightTonnes)
  const totalLabel = basis === 'value' ? `ارزش کل ${flowLabel}` : `وزن کل ${flowLabel}`

  return (
    <aside className="trends-sidecard" aria-label="۱۰ کشور برتر">
      <div className="trends-total-banner">
        <span className="trends-total-banner__label">{totalLabel}</span>
        <strong className="trends-total-banner__val">
          {totalFormatted.value} <span className="trends-total-banner__unit">{totalFormatted.unit}</span>
        </strong>
      </div>

      <div className="trends-sidecard__head">
        <div>
          <h3 className="trends-sidecard__title">۱۰ کشور برتر</h3>
          <span className="trends-eyebrow">
            بر اساس {basis === 'value' ? 'ارزش' : 'وزن'} {flowLabel}
          </span>
        </div>
      </div>

      <ul className="trends-top10">
        {top10.map((c, idx) => {
          const barColor = shareColor(c.sharePct, basis)
          return (
            <li key={c.iso3}>
              <button type="button" className="trends-top10__row" onClick={() => onSelect(c.iso3)}>
                <span className="trends-top10__rank">{fa(idx + 1)}</span>
                <span className="trends-top10__name">{c.nameFa}</span>
                <span className="trends-top10__track" aria-hidden="true">
                  <span
                    className="trends-top10__fill"
                    style={{
                      width: `${Math.max(5, (c.sharePct / maxShare) * 100)}%`,
                      background: barColor,
                    }}
                  />
                </span>
                <span className="trends-top10__share">{formatShare(c.sharePct)}</span>
              </button>
            </li>
          )
        })}
        {hasOther && (
          <li key="__other" className="trends-top10__other-item">
            <div className="trends-top10__row is-other">
              <span className="trends-top10__rank">—</span>
              <span className="trends-top10__name">سایر کشورها</span>
              <span className="trends-top10__track" aria-hidden="true">
                <span
                  className="trends-top10__fill"
                  style={{
                    width: `${Math.max(5, (otherShare / maxShare) * 100)}%`,
                    background: 'var(--brand-neutrals-400, #94a3b8)',
                  }}
                />
              </span>
              <span className="trends-top10__share">{formatShare(otherShare)}</span>
            </div>
          </li>
        )}
      </ul>
    </aside>
  )
}
