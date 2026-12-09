import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Anchor,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Globe,
  Info,
  Route,
  Table,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react'
import { COUNTRY_FA, GOODS, MODE_LABEL, MONTHS, TOTAL_MONTHLY, chokepointById, routeById } from '../../data/routes'
import type { Chokepoint, Month, TradeRoute } from '../../data/routes'
import {
  LEVEL_LABEL,
  breakdownOf,
  cpValue,
  dependencyOf,
  filterRoutes,
  hasRouteFilters,
  insights,
  rankedChokepoints,
  routeValue,
  shareOf,
  totalsOf,
} from '../../lib/routes/metrics'
import type { Filters, Level } from '../../lib/routes/metrics'
import { GOOD_SLUG } from '../../lib/routes/url'
import type { RoutesState } from '../../lib/routes/url'
import { fa, fa1, fa2, km, money, persianMonth } from './format'
import { ChokepointsPieSection, RoutesInfoTip, TransitMonthlyCard } from './RoutesCharts'

export interface PanelProps {
  s: RoutesState
  f: Filters
  hoverCp: string | null
  onHoverCp: (id: string | null) => void
  select: (patch: Partial<RoutesState>) => void
  set: (patch: Partial<RoutesState>) => void
  onTable: (tab: 'routes') => void
}

const short = (name: string) => name.replace(/^بندر\s/, '')
const pct = (n: number) => `${fa1(n)}٪`
const uniq = (xs: string[]) => [...new Set(xs)].join('، ')

function Breadcrumbs({
  s,
  cp,
  route,
  select,
}: {
  s: RoutesState
  cp?: Chokepoint
  route?: TradeRoute
  select: PanelProps['select']
}) {
  const crumbs: { label: string; go?: () => void }[] = [
    {
      label: s.iran ? 'به سمت ایران' : 'همهٔ جریان‌ها',
      go: cp || route ? () => select({ cp: null, route: null }) : undefined,
    },
  ]
  if (cp) crumbs.push({ label: cp.name, go: route ? () => select({ route: null }) : undefined })
  if (route) crumbs.push({ label: `${short(route.from.name)} ← ${short(route.to.name)}` })

  return (
    <nav className="trends-crumbs" aria-label="مسیر">
      {crumbs.map((c, i) => (
        <span key={i} className="rcrumbs__item">
          {i > 0 && <ChevronLeft size={13} aria-hidden="true" />}
          {c.go ? (
            <button type="button" className="trends-crumbs__link" onClick={c.go}>
              {c.label}
            </button>
          ) : (
            <span aria-current="page">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}

function MonthFilterBadge({ month, onClear }: { month: Month; onClear: () => void }) {
  return (
    <button type="button" className="rchip rchip--month" onClick={onClear} aria-label={`برداشتن فیلتر ${persianMonth(month)}`}>
      فقط {persianMonth(month)}
      <X size={12} aria-hidden="true" />
    </button>
  )
}

function goodsOf(routes: TradeRoute[], f: Filters) {
  const m = new Map<string, number>()
  for (const r of routes) {
    const scale = routeValue(r, f) / r.value
    for (const g of r.goods) m.set(g.name, (m.get(g.name) ?? 0) + g.value * scale)
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ key: n, label: n, value: v }))
}

function countriesOf(routes: TradeRoute[], f: Filters, k: 'originCountry' | 'destCountry') {
  const m = new Map<string, number>()
  for (const r of routes) m.set(r[k], (m.get(r[k]) ?? 0) + routeValue(r, f))
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ key: c, label: COUNTRY_FA[c] ?? c, value: v }))
}

function ExposureTag({ level }: { level: Level }) {
  const cls = level === 'high' ? 'is-high' : level === 'medium' ? 'is-medium' : 'is-low'
  return (
    <span className={`routes-risk-tag ${cls}`}>
      {level === 'high' && <AlertTriangle size={12} aria-hidden="true" />}
      ریسک مواجهه {LEVEL_LABEL[level]}
    </span>
  )
}

export function buildRoutesCards(
  p: PanelProps,
): { sideCards: React.ReactNode; bottomCards: React.ReactNode; bottomMode: 'overview' | 'chokepoint' | 'route' } {
  const cp = p.s.cp ? chokepointById(p.s.cp) : undefined
  const route = p.s.route ? routeById(p.s.route) : undefined

  if (route) {
    return buildRouteCards(p, route, cp)
  }
  if (cp) {
    return buildChokepointCards(p, cp)
  }
  return buildOverviewCards(p)
}

// ── 1. Overview Cards ──
function OverviewSideStack({
  monthlySeries,
  selectedMonth,
  onSelectMonth,
  iran,
  routes,
  f,
  onFilterOrigin,
  onFilterDest,
}: {
  monthlySeries: number[]
  selectedMonth: Month | null
  onSelectMonth: (m: Month | null) => void
  iran: boolean
  routes: TradeRoute[]
  f: Filters
  onFilterOrigin: (iso: string) => void
  onFilterDest: (iso: string) => void
}) {
  const [activeTab, setActiveTab] = useState<'monthly' | 'countries' | null>(null)

  return (
    <>
      <div className="routes-stack-launcher" role="tablist" aria-label="جزئیات تکمیلی جریان‌ها">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'monthly'}
          className={`routes-stack-tab ${activeTab === 'monthly' ? 'is-active' : ''}`}
          onClick={() => setActiveTab((cur) => (cur === 'monthly' ? null : 'monthly'))}
        >
          <TrendingUp size={14} aria-hidden="true" />
          <span>روند ماهانه</span>
          <ChevronDown size={13} className="routes-stack-tab__chev" aria-hidden="true" />
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'countries'}
          className={`routes-stack-tab ${activeTab === 'countries' ? 'is-active' : ''}`}
          onClick={() => setActiveTab((cur) => (cur === 'countries' ? null : 'countries'))}
        >
          <Globe size={14} aria-hidden="true" />
          <span>کشورهای اصلی</span>
          <ChevronDown size={13} className="routes-stack-tab__chev" aria-hidden="true" />
        </button>
      </div>

      {activeTab && (
        <div className="routes-stack-panel">
          {activeTab === 'monthly' ? (
            <TransitMonthlyCard
              title="روند ماهانه ارزش جریان‌ها"
              subtitle={iran ? 'واردات دریایی به بنادر ایران' : 'مجموع ماهانه کل تجارت'}
              values={monthlySeries}
              selectedMonth={selectedMonth}
              onSelectMonth={onSelectMonth}
              tone="blue"
              infoText="ارزش عبوری و کل تجارت بر اساس ۱۲ ماه منتهی به آوریل ۲۰۲۶ (ماه پایانی ناقص با خط‌چین)."
            />
          ) : (
            <OverviewCountriesCard
              routes={routes}
              f={f}
              onFilterOrigin={onFilterOrigin}
              onFilterDest={onFilterDest}
            />
          )}
        </div>
      )}
    </>
  )
}

function OverviewCountriesCard({
  routes,
  f,
  onFilterOrigin,
  onFilterDest,
}: {
  routes: TradeRoute[]
  f: Filters
  onFilterOrigin: (iso: string) => void
  onFilterDest: (iso: string) => void
}) {
  const [role, setRole] = useState<'dest' | 'origin'>('dest')
  const rows = countriesOf(routes, f, role === 'dest' ? 'destCountry' : 'originCountry').slice(0, 5)
  const max = Math.max(1e-9, ...rows.map((r) => r.value))

  return (
    <section className="routes-glass-card routes-bars-card" aria-label="کشورهای اصلی جریان تجارت">
      <header className="routes-card-head">
        <div className="routes-card-head__text">
          <h3 className="routes-card-title">کشورهای اصلی جریان تجارت</h3>
        </div>

        <div className="routes-mini-seg" role="group" aria-label="نقش کشورها">
          <button type="button" aria-pressed={role === 'dest'} onClick={() => setRole('dest')}>
            واردکنندگان
          </button>
          <button type="button" aria-pressed={role === 'origin'} onClick={() => setRole('origin')}>
            صادرکنندگان
          </button>
        </div>
      </header>

      {rows.length > 0 ? (
        <ul className="routes-bar-list">
          {rows.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                className="routes-bar-row"
                onClick={() => (role === 'dest' ? onFilterDest(r.key) : onFilterOrigin(r.key))}
                title="فیلتر روی این کشور"
              >
                <span className="routes-bar-row__name">{r.label}</span>
                <span className="routes-bar-row__track" aria-hidden="true">
                  <span className="routes-bar-row__fill routes-bar-row__fill--slate" style={{ width: `${Math.max(8, (r.value / max) * 100)}%` }} />
                </span>
                <span className="routes-bar-row__val">{money(r.value)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="routes-card-note">داده‌ای با فیلترهای فعلی برای نمایش وجود ندارد.</p>
      )}
    </section>
  )
}

function HeroInsightsDropdown({
  iran,
  big,
  notes,
}: {
  iran: boolean
  big?: { cp: Chokepoint; value: number; share: number }
  notes: ReturnType<typeof insights>
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className={`routes-hero-insights ${open ? 'is-open' : ''}`} aria-label="نکات کلیدی">
      <button
        type="button"
        className="routes-insights-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="routes-insights-toggle__text">
          <span className="routes-dep-box__title">چه چیزی مهم است</span>
        </span>
        <ChevronDown size={15} className="routes-insights-toggle__chev" aria-hidden="true" />
      </button>

      {open && (
        <div className="routes-insights-body">
          {iran && big && big.share > 60 && (
            <p className="routes-alert-box" role="note">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>
                {pct(big.share)} واردات دریایی به بنادر ایران از {big.cp.short === 'هرمز' ? 'تنگهٔ هرمز' : big.cp.name} می‌گذرد.
              </span>
            </p>
          )}

          {notes.length > 0 ? (
            <ul className="routes-insight-list">
              {notes.map((n) => (
                <li key={n.kind} className="routes-insight-item">
                  <span className={`rinsights__icon is-${n.tone}`} aria-hidden="true">
                    {n.tone === 'up' ? <TrendingUp size={14} /> : n.tone === 'down' ? <TrendingDown size={14} /> : <Info size={14} />}
                  </span>
                  <div className="routes-insight-item__body">
                    <strong>{n.main}</strong>
                    <span>{n.sub}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="routes-card-note">با برداشتن فیلترها، خلاصه تغییرات گلوگاه‌ها در ۳ ماه کامل اخیر نمایش داده می‌شود.</p>
          )}
        </div>
      )}
    </div>
  )
}

function buildOverviewCards(p: PanelProps) {
  const t = totalsOf(p.f)
  const ranked = rankedChokepoints(p.f)
  const notes = insights(p.f)
  const fromRoutes = hasRouteFilters(p.f)
  const routes = filterRoutes(p.f)
  const big = ranked[0]
  const originsCount = new Set(routes.map((r) => r.originCountry)).size

  const monthlySeries = MONTHS.map((_, idx) => {
    if (!fromRoutes) return TOTAL_MONTHLY.value[idx]
    return routes.reduce((sum, r) => sum + (r.monthly[idx] ?? 0), 0)
  })

  const sideCards = (
    <>
      <section className="routes-glass-card routes-hero-card" aria-label={p.s.iran ? 'خلاصه مسیرهای ایران' : 'خلاصه جریان‌ها'}>
        <div className="routes-hero-head">
          <div className="routes-card-top">
            <Breadcrumbs s={p.s} select={p.select} />
          </div>

          {p.s.month && <MonthFilterBadge month={p.s.month} onClear={() => p.set({ month: null })} />}

          <div className="trends-sidecard__head">
            <div>
              <span className="routes-kicker">{p.s.iran ? 'مقصد بندرهای ایران' : 'شبکه جهانی مسیرها'}</span>
              <h2 className="routes-hero-title">{p.s.iran ? 'به سمت ایران' : 'همهٔ جریان‌ها'}</h2>
            </div>
            {p.s.iran && (
              <button type="button" className="routes-text-btn" onClick={() => p.set({ iran: false })}>
                برگشت به جهان
              </button>
            )}
          </div>
        </div>

        <div className="routes-orange-banner">
          <span className="routes-orange-banner__label">{p.s.iran ? 'ارزش واردات' : 'ارزش کل تجارت'}</span>
          <strong className="routes-orange-banner__val">
            {fa1(t.value)} <span className="routes-orange-banner__unit">میلیارد دلار</span>
          </strong>
        </div>

        <div className="routes-kpi-grid routes-kpi-grid--3">
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">تجارت‌ها</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa(t.trades)}</strong>
          </div>
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">مسیرها</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa(t.routes)}</strong>
          </div>
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">{p.s.iran ? 'کشور مبدأ' : 'وزن معتبر'}</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">
              {p.s.iran ? fa(originsCount) : t.tonnesBn >= 1 ? fa1(Math.round(t.tonnesBn * 100) / 100) : fa1(t.tonnesBn * 1000)}
            </strong>
            {!p.s.iran && <span className="trends-kpi-tile__unit">{t.tonnesBn >= 1 ? 'میلیارد تن' : 'میلیون تن'}</span>}
          </div>
        </div>

        <ChokepointsPieSection
          title={p.s.iran ? 'گلوگاه‌های مسیر ایران' : 'گلوگاه‌ها به ترتیب سهم'}
          items={ranked.map(({ cp, value, share }) => ({
            id: cp.id,
            name: cp.name,
            short: cp.short,
            value,
            share,
          }))}
          hoverCp={p.hoverCp}
          onHoverCp={p.onHoverCp}
        />

        <HeroInsightsDropdown iran={p.s.iran} big={big} notes={notes} />
      </section>

      <OverviewSideStack
        monthlySeries={monthlySeries}
        selectedMonth={p.s.month}
        onSelectMonth={(m) => p.set({ month: m })}
        iran={p.s.iran}
        routes={routes}
        f={p.f}
        onFilterOrigin={(c) => p.set({ origin: [c] })}
        onFilterDest={(c) => p.set({ dest: [c] })}
      />
    </>
  )

  return { sideCards, bottomCards: null, bottomMode: 'overview' as const }
}

// ── 2. Chokepoint Cards ──
function ChokepointCountriesSection({
  through,
  f,
  bd,
  fromRoutes,
  onFilterOrigin,
  onFilterDest,
  onFilterGood,
}: {
  through: TradeRoute[]
  f: Filters
  bd: ReturnType<typeof breakdownOf>
  fromRoutes: boolean
  onFilterOrigin: (iso: string) => void
  onFilterDest: (iso: string) => void
  onFilterGood: (slug: string) => void
}) {
  const [mode, setMode] = useState<'dest' | 'origin' | 'goods'>('origin')

  const originRows =
    bd && !fromRoutes ? bd.origins.map(([c, v]) => ({ key: c, label: COUNTRY_FA[c] ?? c, value: v })) : countriesOf(through, f, 'originCountry')
  const destRows =
    bd && !fromRoutes ? bd.dests.map(([c, v]) => ({ key: c, label: COUNTRY_FA[c] ?? c, value: v })) : countriesOf(through, f, 'destCountry')
  const goodRows =
    bd && !fromRoutes ? bd.goods.map(([n, v]) => ({ key: n, label: n, value: v })) : goodsOf(through, f)

  const rows = (mode === 'origin' ? originRows : mode === 'dest' ? destRows : goodRows).slice(0, 5)
  const max = Math.max(1e-9, ...rows.map((r) => r.value))

  const handleClick = (key: string) => {
    if (mode === 'origin') onFilterOrigin(key)
    else if (mode === 'dest') onFilterDest(key)
    else {
      const slug = GOOD_SLUG[key as (typeof GOODS)[number]]
      if (slug) onFilterGood(slug)
    }
  }

  return (
    <div className="routes-cp-countries">
      <div className="routes-voyage-countries__head">
        <div>
          <span className="routes-dep-box__title">
            {mode === 'origin' ? 'کشورهای مبدأ مرتبط' : mode === 'dest' ? 'کشورهای مقصد مرتبط' : 'کالاهای عبوری اصلی'}
          </span>
        </div>

        <div className="routes-mini-seg" role="group" aria-label="تفکیک گلوگاه">
          <button type="button" aria-pressed={mode === 'origin'} onClick={() => setMode('origin')}>
            مبدأ
          </button>
          <button type="button" aria-pressed={mode === 'dest'} onClick={() => setMode('dest')}>
            مقصد
          </button>
          <button type="button" aria-pressed={mode === 'goods'} onClick={() => setMode('goods')}>
            کالا
          </button>
        </div>
      </div>

      {rows.length > 0 ? (
        <ul className="routes-bar-list">
          {rows.map((r) => (
            <li key={r.key}>
              <button type="button" className="routes-bar-row" onClick={() => handleClick(r.key)} title="فیلتر روی این مورد">
                <span className="routes-bar-row__name">{r.label}</span>
                <span className="routes-bar-row__track" aria-hidden="true">
                  <span className="routes-bar-row__fill" style={{ width: `${Math.max(8, (r.value / max) * 100)}%` }} />
                </span>
                <span className="routes-bar-row__val">{money(r.value)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="routes-card-note">داده‌ای با فیلترهای فعلی برای نمایش وجود ندارد.</p>
      )}
    </div>
  )
}

function ChokepointSideStack({
  cp,
  monthlySeries,
  selectedMonth,
  onSelectMonth,
  shownRoutes,
  remainingRoutes,
  f,
  onSelectRoute,
  onTable,
}: {
  cp: Chokepoint
  monthlySeries: number[]
  selectedMonth: Month | null
  onSelectMonth: (m: Month | null) => void
  shownRoutes: TradeRoute[]
  remainingRoutes: number
  f: Filters
  onSelectRoute: (id: string) => void
  onTable: () => void
}) {
  const [activeTab, setActiveTab] = useState<'monthly' | 'routes' | null>(null)

  return (
    <>
      <div className="routes-stack-launcher" role="tablist" aria-label="نمودارها و مسیرهای گلوگاه">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'monthly'}
          className={`routes-stack-tab ${activeTab === 'monthly' ? 'is-active' : ''}`}
          onClick={() => setActiveTab((cur) => (cur === 'monthly' ? null : 'monthly'))}
        >
          <TrendingUp size={14} aria-hidden="true" />
          <span>روند ماهانه</span>
          <ChevronDown size={13} className="routes-stack-tab__chev" aria-hidden="true" />
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'routes'}
          className={`routes-stack-tab ${activeTab === 'routes' ? 'is-active' : ''}`}
          onClick={() => setActiveTab((cur) => (cur === 'routes' ? null : 'routes'))}
        >
          <Route size={14} aria-hidden="true" />
          <span>مسیرهای عبوری</span>
          <ChevronDown size={13} className="routes-stack-tab__chev" aria-hidden="true" />
        </button>
      </div>

      {activeTab && (
        <div className="routes-stack-panel">
          {activeTab === 'monthly' ? (
            <TransitMonthlyCard
              title="روند ماهانه ارزش عبوری"
              subtitle={`${cp.name} · ${persianMonth(MONTHS[0])} تا ${persianMonth(MONTHS[MONTHS.length - 1])}`}
              values={monthlySeries}
              selectedMonth={selectedMonth}
              onSelectMonth={onSelectMonth}
              tone="orange"
              infoText="ارزش ماهانه تجارت‌های عبوری از این گلوگاه؛ کلیک روی هر ماه فیلتر زمانی نقشه را تنظیم می‌کند."
            />
          ) : (
            <section className="routes-glass-card routes-routes-card" aria-label="مسیرهای عبوری">
              <header className="routes-card-head">
                <div className="routes-card-head__text">
                  <h3 className="routes-card-title">مسیرهای عبوری</h3>
                  <p className="routes-card-sub">برای مشاهده مسیر روی نقشه کلیک کنید</p>
                </div>
              </header>

              <ul className="routes-transit-list">
                {shownRoutes.map((r) => (
                  <li key={r.id}>
                    <button type="button" className="routes-transit-row" onClick={() => onSelectRoute(r.id)}>
                      <span className="routes-transit-row__name">
                        {short(r.from.name)} ← {short(r.to.name)}
                        <span className="routes-transit-row__meta"> ({r.goods[0].name})</span>
                      </span>
                      <span className="routes-transit-row__val">{money(routeValue(r, f))}</span>
                    </button>
                  </li>
                ))}
              </ul>

              {remainingRoutes > 0 && (
                <button type="button" className="routes-more-table-btn" onClick={onTable}>
                  <Table size={13} aria-hidden="true" />
                  <span>مشاهده {fa(remainingRoutes)} مسیر دیگر در جدول</span>
                  <ChevronLeft size={13} aria-hidden="true" />
                </button>
              )}
            </section>
          )}
        </div>
      )}
    </>
  )
}

function buildChokepointCards(p: PanelProps, cp: Chokepoint) {
  const d = dependencyOf(cp)
  const fromRoutes = hasRouteFilters(p.f)
  const through = filterRoutes(p.f)
    .filter((r) => r.chokepoints.includes(cp.id))
    .sort((a, b) => routeValue(b, p.f) - routeValue(a, p.f))
  const bd = breakdownOf(cp.id)
  const value = cpValue(cp, p.f)
  const share = shareOf(cp, p.f)
  const routesN = fromRoutes ? through.length : cp.routes
  const tradesN = fromRoutes
    ? Math.round(through.reduce((t, r) => t + r.trades * (routeValue(r, p.f) / r.value), 0))
    : cp.trades

  const monthlySeries = fromRoutes
    ? MONTHS.map((_, i) => through.reduce((sum, r) => sum + (r.monthly[i] ?? 0), 0))
    : cp.monthly

  const shownRoutes = through.slice(0, 5)
  const remainingRoutes = Math.max(0, routesN - shownRoutes.length)

  const sideCards = (
    <>
      <section className="routes-glass-card routes-hero-card routes-hero-card--cp" aria-label={`جزئیات ${cp.name}`}>
        <div className="routes-hero-head">
          <Breadcrumbs s={p.s} cp={cp} select={p.select} />

          {p.s.month && <MonthFilterBadge month={p.s.month} onClear={() => p.set({ month: null })} />}

          <div className="routes-cp-header">
            <div className="routes-cp-title-wrap">
              <h2 className="routes-hero-title">{cp.name}</h2>
              <div className="routes-specs-wrap routes-cp-info-wrap">
                <button type="button" className="routes-cp-info-btn" aria-label="مشخصات گلوگاه" aria-describedby="cp-specs-pop">
                  <Info size={14} aria-hidden="true" />
                </button>
                <div className="routes-specs-pop" id="cp-specs-pop" role="tooltip">
                  <p className="routes-specs-pop__title">مشخصات</p>
                  <dl className="routes-specs-pop__list">
                    <div>
                      <dt>مبنای ارتباط</dt>
                      <dd>عبور ثبت‌شده در مسیر تجارت</dd>
                    </div>
                    <div>
                      <dt>تجارت‌های دارای ارزش معتبر</dt>
                      <dd>{fa(tradesN)}</dd>
                    </div>
                    <div>
                      <dt>ابعاد جغرافیایی تأییدشده</dt>
                      <dd>در داده‌ها موجود نیست</dd>
                    </div>
                    <div>
                      <dt>سهم از تجارت جهانی</dt>
                      <dd>از این مجموعه داده قابل محاسبه نیست</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
            <ExposureTag level={d.level} />
          </div>
        </div>

        <div className="routes-orange-banner">
          <span className="routes-orange-banner__label">
            <DollarSign size={14} aria-hidden="true" />
            <span>ارزش عبوری</span>
          </span>
          <strong className="routes-orange-banner__val">
            {fa1(Math.round(value * 10) / 10)} <span className="routes-orange-banner__unit">میلیارد دلار</span>
          </strong>
        </div>

        <div className="routes-kpi-grid routes-kpi-grid--2">
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">
              سهم از مسیرهای ثبت‌شده
              <RoutesInfoTip text="سهم گلوگاه = ارزش عبوری ÷ ارزش مسیردار؛ جمع سهم‌ها ۱۰۰ نمی‌شود، چون یک تجارت می‌تواند از چند گلوگاه بگذرد." />
            </span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{pct(share)}</strong>
          </div>

          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">امتیاز مواجهه</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">
              {fa(d.score)} <span className="routes-kpi-inline-unit">از ۱۰۰</span>
            </strong>
          </div>

          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">مسیرها</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa(routesN)}</strong>
          </div>

          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">تعداد تجارت‌ها</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa(tradesN)}</strong>
          </div>
        </div>

        <ChokepointCountriesSection
          through={through}
          f={p.f}
          bd={bd}
          fromRoutes={fromRoutes}
          onFilterOrigin={(c) => p.set({ origin: [c] })}
          onFilterDest={(c) => p.set({ dest: [c] })}
          onFilterGood={(slug) => p.set({ goods: [slug] })}
        />
      </section>

      <ChokepointSideStack
        key={cp.id}
        cp={cp}
        monthlySeries={monthlySeries}
        selectedMonth={p.s.month}
        onSelectMonth={(m) => p.set({ month: m })}
        shownRoutes={shownRoutes}
        remainingRoutes={remainingRoutes}
        f={p.f}
        onSelectRoute={(id) => p.select({ route: id })}
        onTable={() => p.onTable('routes')}
      />
    </>
  )

  return { sideCards, bottomCards: null, bottomMode: 'chokepoint' as const }
}

// ── 3. Route Cards ──
function RouteVoyageAndCountriesCard({
  r,
  cpIds,
  value,
  originName,
  destName,
  onSelectCp,
  onFilterOrigin,
  onFilterDest,
}: {
  r: TradeRoute
  cpIds: string[]
  value: number
  originName: string
  destName: string
  onSelectCp: (id: string) => void
  onFilterOrigin: (iso: string) => void
  onFilterDest: (iso: string) => void
}) {
  const [role, setRole] = useState<'dest' | 'origin'>('dest')
  const activeCountry = role === 'dest' ? destName : originName

  return (
    <section className="routes-glass-card routes-voyage-card" aria-label="مسیر و گلوگاه‌های کاندید عبوری">
      <header className="routes-card-head">
        <div className="routes-card-head__text">
          <h3 className="routes-card-title">مسیر و گلوگاه‌های کاندید عبوری</h3>
          <p className="routes-card-sub">ترتیب عبور، امتیاز مواجهه و کلیک برای مشاهده گلوگاه</p>
        </div>
        <span className="routes-card-unit">{km(r.km)}</span>
      </header>

      <div className="routes-vtimeline__cols">
        <span>نقطه عبور</span>
        <span className="routes-vtimeline__cols-score">
          امتیاز مواجهه
          <RoutesInfoTip text="امتیاز مواجهه (۰ تا ۱۰۰) میزان حساسیت و تمرکز ریسک در عبور از این گلوگاه را نشان می‌دهد." />
        </span>
      </div>

      <ol className="routes-vtimeline">
        <li className="routes-vtimeline__stop routes-vtimeline__stop--port" title={`${r.from.name} · ${r.from.code}`}>
          <span className="routes-vtimeline__rail" aria-hidden="true">
            <span className="routes-vtimeline__port-icon">
              <Anchor size={11} />
            </span>
          </span>
          <div className="routes-vtimeline__port-row">
            <span className="routes-vtimeline__label">
              <strong className="routes-vtimeline__name">{short(r.from.name)}</strong>
              <span className="routes-vtimeline__sub"> ({originName})</span>
            </span>
            <span className="routes-vtimeline__tag">مبدأ</span>
          </div>
        </li>

        {cpIds.length > 0 ? (
          cpIds.map((id, i) => {
            const c = chokepointById(id)!
            const dep = dependencyOf(c)
            return (
              <li key={id} className="routes-vtimeline__stop">
                <button
                  type="button"
                  className={`routes-vtimeline__cp is-${dep.level}`}
                  onClick={() => onSelectCp(id)}
                  aria-label={`${i + 1}. ${c.name} · امتیاز مواجهه ${fa(dep.score)} درصد`}
                >
                  <span className="routes-vtimeline__rail" aria-hidden="true">
                    <span className="routes-vtimeline__num">{fa(i + 1)}</span>
                  </span>
                  <span className="routes-vtimeline__cp-name">{c.name}</span>
                  <span className="routes-vtimeline__score">{fa(dep.score)}٪</span>
                </button>
              </li>
            )
          })
        ) : (
          <li className="routes-vtimeline__stop routes-vtimeline__stop--empty">
            <span className="routes-vtimeline__rail" aria-hidden="true">
              <span className="routes-vtimeline__dot" />
            </span>
            <span className="routes-vtimeline__empty-note">گلوگاه کاندیدی در این مسیر ثبت نشده است.</span>
          </li>
        )}

        <li className="routes-vtimeline__stop routes-vtimeline__stop--port" title={`${r.to.name} · ${r.to.code}`}>
          <span className="routes-vtimeline__rail" aria-hidden="true">
            <span className="routes-vtimeline__port-icon is-dest">
              <Anchor size={11} />
            </span>
          </span>
          <div className="routes-vtimeline__port-row">
            <span className="routes-vtimeline__label">
              <strong className="routes-vtimeline__name">{short(r.to.name)}</strong>
              <span className="routes-vtimeline__sub"> ({destName})</span>
            </span>
            <span className="routes-vtimeline__tag">مقصد</span>
          </div>
        </li>
      </ol>

      <div className="routes-voyage-countries">
        <div className="routes-voyage-countries__head">
          <span className="routes-dep-box__title">کشورهای اصلی این مسیر</span>
          <div className="routes-mini-seg" role="group" aria-label="مبدأ یا مقصد مسیر">
            <button type="button" aria-pressed={role === 'dest'} onClick={() => setRole('dest')}>
              واردکننده
            </button>
            <button type="button" aria-pressed={role === 'origin'} onClick={() => setRole('origin')}>
              صادرکننده
            </button>
          </div>
        </div>

        <button
          type="button"
          className="routes-country-kv-row"
          onClick={() => (role === 'dest' ? onFilterDest(r.destCountry) : onFilterOrigin(r.originCountry))}
          title="فیلتر روی این کشور"
        >
          <span className="routes-country-kv-row__name">{activeCountry}</span>
          <span className="routes-country-kv-row__val">{money(value)}</span>
        </button>
      </div>
    </section>
  )
}

function RouteSideStack({
  p,
  r,
  value,
  originName,
  destName,
}: {
  p: PanelProps
  r: TradeRoute
  value: number
  originName: string
  destName: string
}) {
  const [activeTab, setActiveTab] = useState<'monthly' | 'voyage' | null>(null)

  return (
    <>
      <div className="routes-stack-launcher" role="tablist" aria-label="جزئیات تکمیلی مسیر">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'monthly'}
          className={`routes-stack-tab ${activeTab === 'monthly' ? 'is-active' : ''}`}
          onClick={() => setActiveTab((cur) => (cur === 'monthly' ? null : 'monthly'))}
        >
          <TrendingUp size={14} aria-hidden="true" />
          <span>روند ماهانه</span>
          <ChevronDown size={13} className="routes-stack-tab__chev" aria-hidden="true" />
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'voyage'}
          className={`routes-stack-tab ${activeTab === 'voyage' ? 'is-active' : ''}`}
          onClick={() => setActiveTab((cur) => (cur === 'voyage' ? null : 'voyage'))}
        >
          <Route size={14} aria-hidden="true" />
          <span>مسیر و گلوگاه‌ها</span>
          <ChevronDown size={13} className="routes-stack-tab__chev" aria-hidden="true" />
        </button>
      </div>

      {activeTab && (
        <div className="routes-stack-panel">
          {activeTab === 'monthly' ? (
            <TransitMonthlyCard
              title="روند ماهانه ارزش مسیر"
              subtitle={`${short(r.from.name)} ← ${short(r.to.name)}`}
              values={r.monthly}
              selectedMonth={p.s.month}
              onSelectMonth={(m) => p.set({ month: m })}
              tone="orange"
            />
          ) : (
            <RouteVoyageAndCountriesCard
              r={r}
              cpIds={r.chokepoints}
              value={value}
              originName={originName}
              destName={destName}
              onSelectCp={(id) => p.select({ cp: id, route: null })}
              onFilterOrigin={(iso) => p.set({ origin: [iso] })}
              onFilterDest={(iso) => p.set({ dest: [iso] })}
            />
          )}
        </div>
      )}
    </>
  )
}

function RouteSwitcherBar({
  routes,
  current,
  f,
  onSelect,
}: {
  routes: TradeRoute[]
  current: TradeRoute
  f: Filters
  onSelect: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const idx = Math.max(0, routes.findIndex((x) => x.id === current.id))
  const total = routes.length

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (total <= 1) return null

  const prevIdx = (idx - 1 + total) % total
  const nextIdx = (idx + 1) % total

  return (
    <div className="routes-switcher" ref={rootRef}>
      <button
        type="button"
        className="routes-switcher__nav"
        aria-label="مسیر قبلی"
        title="مسیر قبلی"
        onClick={() => {
          setOpen(false)
          onSelect(routes[prevIdx].id)
        }}
      >
        <ChevronRight size={14} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="routes-switcher__pick"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>جابه جایی بین مسیرها ({fa(idx + 1)} از {fa(total)})</span>
        <ChevronDown size={13} className={`routes-switcher__chev ${open ? 'is-open' : ''}`} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="routes-switcher__nav"
        aria-label="مسیر بعدی"
        title="مسیر بعدی"
        onClick={() => {
          setOpen(false)
          onSelect(routes[nextIdx].id)
        }}
      >
        <ChevronLeft size={14} aria-hidden="true" />
      </button>

      {open && (
        <ul className="routes-switcher__pop" role="listbox" aria-label="انتخاب مسیر">
          {routes.map((item) => {
            const active = item.id === current.id
            return (
              <li key={item.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  className={active ? 'is-active' : ''}
                  onClick={() => {
                    setOpen(false)
                    onSelect(item.id)
                  }}
                >
                  <span className="routes-switcher__opt">
                    <span className="routes-switcher__opt-name">
                      {short(item.from.name)} ← {short(item.to.name)}
                    </span>
                    <span className="routes-switcher__opt-meta">{item.goods[0]?.name}</span>
                  </span>
                  <span className="routes-switcher__opt-end">
                    <span className="routes-switcher__opt-val">{money(routeValue(item, f))}</span>
                    {active && <Check size={13} className="routes-switcher__check" aria-hidden="true" />}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function buildRouteCards(p: PanelProps, r: TradeRoute, cp?: Chokepoint) {
  const value = routeValue(r, p.f)
  const originName = COUNTRY_FA[r.originCountry] ?? r.originCountry
  const destName = COUNTRY_FA[r.destCountry] ?? r.destCountry
  const goodsNames = uniq(r.goods.map((g) => g.name))
  const cargoForms = uniq(r.goods.map((g) => g.form))
  const vesselPatterns = uniq(r.goods.map((g) => g.vessel))

  const allFiltered = filterRoutes(p.f)
  const scoped = (cp ? allFiltered.filter((x) => x.chokepoints.includes(cp.id)) : allFiltered)
    .slice()
    .sort((a, b) => routeValue(b, p.f) - routeValue(a, p.f))
  const contextRoutes = scoped.some((x) => x.id === r.id) ? scoped : [r, ...scoped]

  const sideCards = (
    <>
      <section className="routes-glass-card routes-hero-card routes-hero-card--route" aria-label={`جزئیات مسیر ${r.from.name} به ${r.to.name}`}>
        <div className="routes-hero-head">
          <Breadcrumbs s={p.s} cp={cp} route={r} select={p.select} />

          <RouteSwitcherBar
            routes={contextRoutes}
            current={r}
            f={p.f}
            onSelect={(id) => p.select({ route: id })}
          />

          {p.s.month && <MonthFilterBadge month={p.s.month} onClear={() => p.set({ month: null })} />}

          <h2 className="routes-hero-title">
            {short(r.from.name)} <span className="routes-hero-title__country">({originName})</span> ← {short(r.to.name)}{' '}
            <span className="routes-hero-title__country">({destName})</span>
          </h2>
        </div>

        <div className="routes-orange-banner">
          <span className="routes-orange-banner__label">
            <DollarSign size={14} aria-hidden="true" />
            <span>ارزش تجارت</span>
          </span>
          <strong className="routes-orange-banner__val">
            {fa2(Math.round(value * 100) / 100)} <span className="routes-orange-banner__unit">میلیارد دلار</span>
          </strong>
        </div>

        <div className="routes-kpi-grid routes-kpi-grid--3">
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">تجارت‌ها</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa(r.trades)}</strong>
          </div>
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">وزن معتبر</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa2(r.tonnes)}</strong>
            <span className="trends-kpi-tile__unit">میلیون تن</span>
          </div>
          <div className="trends-kpi-tile" title={km(r.km)}>
            <span className="trends-kpi-tile__label">مسافت</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa(Math.round(r.km / 100) * 100)}</strong>
            <span className="trends-kpi-tile__unit">کیلومتر</span>
          </div>
        </div>

        <div className="routes-dep-box routes-dep-box--borderless">
          <div className="routes-dep-box__head">
            <span className="routes-dep-box__title">مشخصات مسیر</span>
          </div>

          <div className="routes-specs-rows routes-specs-rows--route">
            <div>
              <span>کشور مبدأ</span>
              <strong>{originName}</strong>
            </div>
            <div>
              <span>کشور مقصد</span>
              <strong>{destName}</strong>
            </div>
            <div>
              <span>بندر بارگیری</span>
              <strong>
                {short(r.from.name)} <span dir="ltr">({r.from.code})</span>
              </strong>
            </div>
            <div>
              <span>بندر تخلیه</span>
              <strong>
                {short(r.to.name)} <span dir="ltr">({r.to.code})</span>
              </strong>
            </div>
            <div>
              <span>روش حمل</span>
              <strong>{r.modeEstimated ? `احتمالاً ${MODE_LABEL[r.mode]}` : MODE_LABEL[r.mode]}</strong>
            </div>
            <div>
              <span>شکل محموله</span>
              <strong>{cargoForms}</strong>
            </div>
            <div>
              <span>الگوی شناور</span>
              <strong>{vesselPatterns}</strong>
            </div>
            <div>
              <span>کالاها</span>
              <strong>{goodsNames}</strong>
            </div>
          </div>
        </div>
      </section>

      <RouteSideStack key={r.id} p={p} r={r} value={value} originName={originName} destName={destName} />
    </>
  )

  return { sideCards, bottomCards: null, bottomMode: 'route' as const }
}
