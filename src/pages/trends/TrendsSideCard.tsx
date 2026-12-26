import type { ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, ChevronLeft, PieChart } from '../../components/ui/icons'
import { InfoGuideTip } from '../../components/ui/InfoGuideTip'
import type { CalcBasis, CountrySummary, TradeFlow, TradeTimeHorizon } from '../../data/tradeFlows'
import { fa } from '../routes/format'
import { formatShare, formatUsd, formatWeight } from './trendsFormat'

function RankMedal({ rank }: { rank: 1 | 2 | 3 }) {
  return (
    <span
      className={`trends-top10__badge trends-top10__badge--${rank}`}
      aria-label={`رتبه ${fa(rank)}`}
    >
      {fa(rank)}
    </span>
  )
}

export function TrendsSideCard({
  countries,
  selected,
  flow,
  basis,
  horizon = '12m',
  totalValueUsd,
  totalWeightTonnes,
  onSelect,
  onOpenPerformance,
  headerAction,
}: {
  countries: CountrySummary[]
  selected: CountrySummary | null
  flow: TradeFlow
  basis: CalcBasis
  horizon?: TradeTimeHorizon
  totalValueUsd: number
  totalWeightTonnes: number
  onSelect: (iso3: string | null) => void
  onOpenPerformance: (iso3: string) => void
  headerAction?: ReactNode
}) {
  const flowLabel = flow === 'import' ? 'واردات' : 'صادرات'
  const changeCompareLabel = horizon === '7y' ? 'نسبت به سال قبل' : 'نسبت به سه‌ماهه قبل'

  if (selected) {
    const usd = formatUsd(selected.totalValueUsd)
    const wt = formatWeight(selected.totalWeightTonnes)
    const yoy = selected.yoyGrowthPct

    return (
      <aside className="trends-sidecard" aria-label={`جزئیات ${selected.nameFa}`}>
        <div className="trends-sidecard__top-row">
          <nav className="trends-crumbs" aria-label="مسیر">
            <button type="button" className="trends-crumbs__link" onClick={() => onSelect(null)}>
              همه کشورها
            </button>
            <ChevronLeft size={13} aria-hidden="true" />
            <span aria-current="page">{selected.nameFa}</span>
          </nav>
          {headerAction}
        </div>

        <div className="trends-sidecard__head trends-sidecard__head--country">
          <div className="trends-sidecard__identity">
            <h3 className="trends-country-title">{selected.nameFa}</h3>
            <span className="trends-rank-tag">رتبه {fa(selected.rank)}</span>
          </div>
          <button type="button" className="trends-perf-link" onClick={() => onOpenPerformance(selected.iso3)}>
            <span>عملکرد تجارت</span>
            <ArrowLeft size={14} aria-hidden="true" />
          </button>
        </div>

        <div className="trends-share-row">
          <span className="trends-share-row__label">
            <PieChart size={14} aria-hidden="true" />
            <span>سهم از {flowLabel}</span>
          </span>
          <strong className="trends-share-row__val">{formatShare(selected.sharePct)}</strong>
        </div>

        <div className="trends-kpi-trio">
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">ارزش</span>
            <strong className="trends-kpi-tile__val">
              {usd.value} <span className="trends-kpi-tile__unit">{usd.unit}</span>
            </strong>
          </div>
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">وزن</span>
            <strong className="trends-kpi-tile__val">
              {wt.value} <span className="trends-kpi-tile__unit">{wt.unit}</span>
            </strong>
          </div>
          <div
            className="trends-kpi-tile"
            title={`تغییر ${changeCompareLabel}`}
            aria-label={
              yoy !== null
                ? `تغییر ${changeCompareLabel} ${yoy >= 0 ? 'افزایش' : 'کاهش'} ${Math.abs(yoy).toLocaleString('fa-IR')} درصد`
                : `تغییر ${changeCompareLabel} نامشخص`
            }
          >
            <span className="trends-kpi-tile__label">
              تغییر
              <InfoGuideTip text={`تغییر ${changeCompareLabel}`} iconSize={12} portalClassName="trends-page" />
            </span>
            {yoy !== null ? (
              <strong className={`trends-kpi-tile__val trends-kpi-tile__val--delta ${yoy >= 0 ? 'is-up' : 'is-down'}`} dir="ltr">
                {yoy >= 0 ? <ArrowUp size={13} strokeWidth={2.4} aria-hidden="true" /> : <ArrowDown size={13} strokeWidth={2.4} aria-hidden="true" />}
                {Math.abs(yoy).toLocaleString('fa-IR')}٪
              </strong>
            ) : (
              <strong className="trends-kpi-tile__val">—</strong>
            )}
          </div>
        </div>
      </aside>
    )
  }

  const top10 = countries.slice(0, 10)
  const top10Share = top10.reduce((s, c) => s + c.sharePct, 0)
  const otherShare = Math.max(0, 100 - top10Share)
  const hasOther = otherShare > 0.05 && (countries.length > 10 || top10Share < 99.9)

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
        {headerAction}
      </div>

      <ul className="trends-top10">
        {top10.map((c, idx) => {
          const rank = idx + 1
          const isTop3 = rank <= 3
          return (
            <li key={c.iso3}>
              <button
                type="button"
                className={`trends-top10__row ${isTop3 ? `is-top3 is-rank-${rank}` : ''}`}
                onClick={() => onSelect(c.iso3)}
              >
                <span className="trends-top10__rank">
                  {rank <= 3 ? <RankMedal rank={rank as 1 | 2 | 3} /> : fa(rank)}
                </span>
                <span className="trends-top10__name">{c.nameFa}</span>
                <span className="trends-top10__leader" aria-hidden="true" />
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
              <span className="trends-top10__leader" aria-hidden="true" />
              <span className="trends-top10__share">{formatShare(otherShare)}</span>
            </div>
          </li>
        )}
      </ul>
    </aside>
  )
}
