import { useState } from 'react'
import {
  AlertTriangle,
  ChevronLeft,
  Info,
  Link2,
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
import { notify } from '../../lib/alertStore'
import { fa, fa1, fa2, km, money, persianMonth } from './format'
import { RoutesInfoTip, TransitMonthlyCard } from './RoutesCharts'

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

const copyShareLink = () => {
  navigator.clipboard?.writeText(window.location.href).then(
    () => notify('لینک کپی شد'),
    () => notify('کپی لینک انجام نشد'),
  )
}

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
function OverviewRankedCard(p: PanelProps) {
  const [all, setAll] = useState(false)
  const ranked = rankedChokepoints(p.f)
  const max = Math.max(1, ...ranked.map((x) => x.share))
  const list = p.s.iran ? ranked : all ? ranked : ranked.slice(0, 6)

  return (
    <section className="routes-glass-card routes-list-card" aria-label="گلوگاه‌ها به ترتیب سهم">
      <div className="trends-sidecard__head">
        <div>
          <h3 className="trends-sidecard__title">
            {p.s.iran ? 'گلوگاه‌های مسیر ایران' : 'گلوگاه‌ها به ترتیب سهم'}
          </h3>
          <span className="trends-eyebrow">برای جزئیات روی هر گلوگاه کلیک کنید</span>
        </div>
        {!p.s.iran && ranked.length > 6 && (
          <button type="button" className="routes-text-btn" onClick={() => setAll((v) => !v)}>
            {all ? 'کمتر' : `همه (${fa(ranked.length)})`}
          </button>
        )}
      </div>

      <ul className="routes-rank-list">
        {list.map(({ cp, value, share }) => {
          const level = dependencyOf(cp).level
          return (
            <li key={cp.id}>
              <button
                type="button"
                className={`routes-rank-row ${p.hoverCp === cp.id ? 'is-hover' : ''}`}
                onMouseEnter={() => p.onHoverCp(cp.id)}
                onMouseLeave={() => p.onHoverCp(null)}
                onFocus={() => p.onHoverCp(cp.id)}
                onBlur={() => p.onHoverCp(null)}
                onClick={() => p.select({ cp: cp.id, route: null })}
              >
                <span className={`rdot rdot--${level}`} aria-hidden="true" />
                <span className="routes-rank-row__name">{cp.short}</span>
                <span className="routes-rank-row__track" aria-hidden="true">
                  <span className={`rbar rbar--${level}`} style={{ width: `${Math.max(5, (share / max) * 100)}%` }} />
                </span>
                <span className="routes-rank-row__share">{pct(share)}</span>
                <span className="routes-rank-row__val">{money(value, false)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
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
    <section className="routes-glass-card routes-bars-card" aria-label="کشورهای اصلی در تجارت‌های انتخاب‌شده">
      <header className="routes-card-head">
        <div className="routes-card-head__text">
          <h3 className="routes-card-title">کشورهای اصلی در تجارت‌های انتخاب‌شده</h3>
          <p className="routes-card-sub">کلیک برای فیلتر روی نقشه</p>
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
        <Breadcrumbs s={p.s} select={p.select} />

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

        <p className="routes-card-note">
          {fromRoutes
            ? `محاسبه از ${fa(routes.length)} مسیر نمونهٔ مطابق فیلتر.`
            : `${money(t.routed)} (${fa(Math.round((t.routed / Math.max(0.1, t.value)) * 100))}٪) مسیر ثبت‌شده دارد.`}
        </p>
      </section>

      <OverviewRankedCard {...p} />
    </>
  )

  const bottomCards = (
    <>
      <TransitMonthlyCard
        title="روند ماهانه ارزش جریان‌ها"
        subtitle={p.s.iran ? 'واردات دریایی به بنادر ایران' : 'مجموع ماهانه کل تجارت'}
        values={monthlySeries}
        selectedMonth={p.s.month}
        onSelectMonth={(m) => p.set({ month: m })}
        tone="blue"
        infoText="ارزش عبوری و کل تجارت بر اساس ۱۲ ماه منتهی به آوریل ۲۰۲۶ (ماه پایانی ناقص با خط‌چین)."
      />

      <OverviewCountriesCard
        routes={routes}
        f={p.f}
        onFilterOrigin={(c) => p.set({ origin: [c] })}
        onFilterDest={(c) => p.set({ dest: [c] })}
      />

      <section className="routes-glass-card routes-insights-card" aria-label="نکات کلیدی">
        <header className="routes-card-head">
          <div className="routes-card-head__text">
            <h3 className="routes-card-title">چه چیزی مهم است</h3>
            <p className="routes-card-sub">تمرکز گلوگاه‌ها و تغییرات سه‌ماهه</p>
          </div>
          <div className="routes-head-btns">
            <button type="button" className="routes-mini-btn" onClick={() => p.onTable('routes')} title="نمای جدول">
              <Table size={13} aria-hidden="true" />
              جدول
            </button>
            <button type="button" className="routes-mini-btn" onClick={copyShareLink} title="کپی لینک">
              <Link2 size={13} aria-hidden="true" />
            </button>
          </div>
        </header>

        {p.s.iran && big && big.share > 60 && (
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
                  {n.tone === 'up' ? <TrendingUp size={15} /> : n.tone === 'down' ? <TrendingDown size={15} /> : <Info size={15} />}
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
      </section>
    </>
  )

  return { sideCards, bottomCards, bottomMode: 'overview' as const }
}

// ── 2. Chokepoint Cards ──
function ChokepointCountriesCard({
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
    <section className="routes-glass-card routes-bars-card" aria-label="کشورها و کالاهای مرتبط">
      <header className="routes-card-head">
        <div className="routes-card-head__text">
          <h3 className="routes-card-title">
            {mode === 'origin' ? 'کشورهای مبدأ مرتبط' : mode === 'dest' ? 'کشورهای مقصد مرتبط' : 'کالاهای عبوری اصلی'}
          </h3>
          <p className="routes-card-sub">کلیک برای فیلتر روی نقشه</p>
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
      </header>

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
    </section>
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
      <section className="routes-glass-card routes-hero-card" aria-label={`جزئیات ${cp.name}`}>
        <Breadcrumbs s={p.s} cp={cp} select={p.select} />

        {p.s.month && <MonthFilterBadge month={p.s.month} onClear={() => p.set({ month: null })} />}

        <div className="routes-cp-header">
          <h2 className="routes-hero-title">{cp.name}</h2>
          <ExposureTag level={d.level} />
        </div>

        <div className="routes-orange-banner">
          <span className="routes-orange-banner__label">ارزش عبوری</span>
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
      </section>

      <section className="routes-glass-card routes-compact-card" aria-label="جایگزین و مشخصات گلوگاه">
        {cp.alt && (
          <p className="routes-alt-note">
            <strong>مسیر جایگزین:</strong> {cp.alt}
          </p>
        )}

        <div className="routes-mini-actions">
          <div className="routes-specs-wrap">
            <button type="button" className="abtn abtn--secondary abtn--sm routes-specs-btn" aria-describedby="cp-specs-pop">
              <Info size={14} aria-hidden="true" />
              مشخصات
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
      </section>
    </>
  )

  const bottomCards = (
    <>
      <TransitMonthlyCard
        title="روند ماهانه ارزش عبوری"
        subtitle={`${cp.name} · ${persianMonth(MONTHS[0])} تا ${persianMonth(MONTHS[MONTHS.length - 1])}`}
        values={monthlySeries}
        selectedMonth={p.s.month}
        onSelectMonth={(m) => p.set({ month: m })}
        tone="orange"
        infoText="ارزش ماهانه تجارت‌های عبوری از این گلوگاه؛ کلیک روی هر ماه فیلتر زمانی نقشه را تنظیم می‌کند."
      />

      <section className="routes-glass-card routes-routes-card" aria-label="مسیرهای عبوری">
        <header className="routes-card-head">
          <div className="routes-card-head__text">
            <h3 className="routes-card-title">مسیرهای عبوری</h3>
            <p className="routes-card-sub">برای مشاهده مسیر روی نقشه کلیک کنید</p>
          </div>
          {remainingRoutes > 0 && (
            <button type="button" className="routes-text-btn" onClick={() => p.onTable('routes')}>
              +{fa(remainingRoutes)} مسیر دیگر
            </button>
          )}
        </header>

        <ul className="routes-transit-list">
          {shownRoutes.map((r) => (
            <li key={r.id}>
              <button type="button" className="routes-transit-row" onClick={() => p.select({ route: r.id })}>
                <span className="routes-transit-row__tick" aria-hidden="true" />
                <span className="routes-transit-row__name">
                  {short(r.from.name)} ← {short(r.to.name)}
                </span>
                <span className="routes-transit-row__meta">{r.goods[0].name}</span>
                <span className="routes-transit-row__val">{money(routeValue(r, p.f))}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <ChokepointCountriesCard
        through={through}
        f={p.f}
        bd={bd}
        fromRoutes={fromRoutes}
        onFilterOrigin={(c) => p.set({ origin: [c] })}
        onFilterDest={(c) => p.set({ dest: [c] })}
        onFilterGood={(slug) => p.set({ goods: [slug] })}
      />
    </>
  )

  return { sideCards, bottomCards, bottomMode: 'chokepoint' as const }
}

// ── 3. Route Cards ──
const listFa = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join('، ')} و ${xs[xs.length - 1]}`)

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
    <section className="routes-glass-card routes-voyage-card" aria-label="مسیر و گلوگاه‌های عبوری">
      <header className="routes-card-head">
        <div className="routes-card-head__text">
          <h3 className="routes-card-title">مسیر و گلوگاه‌های عبوری</h3>
          <p className="routes-card-sub">ترتیب بنادر و گلوگاه‌های کاندید در سفر</p>
        </div>
        <span className="routes-card-unit">{km(r.km)}</span>
      </header>

      <ol className="rstrip">
        <li className="rstrip__port" title={`${r.from.name} · ${r.from.code}`}>
          <span className="rstrip__sq" aria-hidden="true" />
          <span>{short(r.from.name)}</span>
        </li>
        {cpIds.map((id, i) => {
          const c = chokepointById(id)!
          return (
            <li key={id}>
              <button
                type="button"
                className={`rstrip__cp rstrip__cp--${dependencyOf(c).level}`}
                onClick={() => onSelectCp(id)}
                aria-label={`${i + 1}. ${c.name}`}
              >
                <span className="rstrip__n">{fa(i + 1)}</span>
                <span>{c.short}</span>
              </button>
            </li>
          )
        })}
        <li className="rstrip__port" title={`${r.to.name} · ${r.to.code}`}>
          <span className="rstrip__sq" aria-hidden="true" />
          <span>{short(r.to.name)}</span>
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
          className="routes-bar-row"
          onClick={() => (role === 'dest' ? onFilterDest(r.destCountry) : onFilterOrigin(r.originCountry))}
          title="فیلتر روی این کشور"
        >
          <span className="routes-bar-row__name">{activeCountry}</span>
          <span className="routes-bar-row__track" aria-hidden="true">
            <span className="routes-bar-row__fill routes-bar-row__fill--slate" style={{ width: '100%' }} />
          </span>
          <span className="routes-bar-row__val">{money(value)}</span>
        </button>
      </div>
    </section>
  )
}

function buildRouteCards(p: PanelProps, r: TradeRoute, cp?: Chokepoint) {
  const value = routeValue(r, p.f)
  const originName = COUNTRY_FA[r.originCountry] ?? r.originCountry
  const destName = COUNTRY_FA[r.destCountry] ?? r.destCountry
  const goodsNames = uniq(r.goods.map((g) => g.name))
  const cargoForms = uniq(r.goods.map((g) => g.form))
  const vesselPatterns = uniq(r.goods.map((g) => g.vessel))

  const routeCps = r.chokepoints
    .map((id) => chokepointById(id))
    .filter((c): c is Chokepoint => Boolean(c))

  const sideCards = (
    <>
      <section className="routes-glass-card routes-hero-card" aria-label={`جزئیات مسیر ${r.from.name} به ${r.to.name}`}>
        <Breadcrumbs s={p.s} cp={cp} route={r} select={p.select} />

        {p.s.month && <MonthFilterBadge month={p.s.month} onClear={() => p.set({ month: null })} />}

        <div>
          <p className="routes-kicker">
            مسیر تجارت · {originName} ← {destName}
          </p>
          <h2 className="routes-hero-title">
            {short(r.from.name)} ← {short(r.to.name)}
          </h2>
        </div>

        <div className="routes-orange-banner">
          <span className="routes-orange-banner__label">ارزش مسیر</span>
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
            <span className="trends-kpi-tile__label">ماه فعال</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa(r.activeMonths)}</strong>
            <span className="trends-kpi-tile__unit">از {fa(MONTHS.length)} ماه</span>
          </div>
          <div className="trends-kpi-tile">
            <span className="trends-kpi-tile__label">وزن معتبر</span>
            <strong className="trends-kpi-tile__val routes-kpi-val--sm">{fa2(r.tonnes)}</strong>
            <span className="trends-kpi-tile__unit">میلیون تن</span>
          </div>
        </div>

        {routeCps.length > 0 && (
          <div className="routes-dep-box">
            <div className="routes-dep-box__head">
              <span className="routes-dep-box__title">گلوگاه‌های کاندید این مسیر</span>
              <span className="routes-card-unit">امتیاز مواجهه</span>
            </div>
            <ul className="routes-route-cps">
              {routeCps.map((c) => {
                const dep = dependencyOf(c)
                return (
                  <li key={c.id}>
                    <button type="button" className="routes-route-cp-row" onClick={() => p.select({ cp: c.id, route: null })}>
                      <span className={`rdot rdot--${dep.level}`} aria-hidden="true" />
                      <span className="routes-route-cp-row__name">{c.name}</span>
                      <span className="routes-route-cp-row__track" aria-hidden="true">
                        <span className={`rbar rbar--${dep.level}`} style={{ width: `${dep.score}%` }} />
                      </span>
                      <span className="routes-route-cp-row__val">{fa(dep.score)}٪</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </section>

      <section className="routes-glass-card routes-compact-card" aria-label="مشخصات مسیر و جایگزین">
        <div className="routes-dep-box__head">
          <span className="routes-dep-box__title">مشخصات مسیر</span>
          <span className="routes-card-unit">
            {MODE_LABEL[r.mode]}
            {r.modeEstimated ? ' (برآورد)' : ''}
          </span>
        </div>

        <div className="routes-specs-rows">
          <div>
            <span>مسافت</span>
            <strong>{km(r.km)}</strong>
          </div>
          <div>
            <span>بندر بارگیری</span>
            <strong dir="ltr">
              {short(r.from.name)} ({r.from.code})
            </strong>
          </div>
          <div>
            <span>بندر تخلیه</span>
            <strong dir="ltr">
              {short(r.to.name)} ({r.to.code})
            </strong>
          </div>
          <div>
            <span>کالاها</span>
            <strong>{goodsNames}</strong>
          </div>
          <div>
            <span>شکل محموله</span>
            <strong>{cargoForms}</strong>
          </div>
          <div>
            <span>الگوی شناور</span>
            <strong>{vesselPatterns}</strong>
          </div>
        </div>

        {r.alternative ? (
          <p className="routes-alt-note">
            <strong>مسیر جایگزین ({r.alternative.via}):</strong> {km(r.alternative.km)} ({fa(r.alternative.extraKm)}+) · حدود{' '}
            {fa(r.alternative.extraDays)} روز بیشتر · بدون {listFa(r.alternative.skips.map((x) => chokepointById(x)!.short))}
          </p>
        ) : (
          <p className="routes-card-note">برای این مسیر جایگزین دریایی کوتاه‌تری در مدل ثبت نشده است.</p>
        )}
      </section>
    </>
  )

  const bottomCards = (
    <>
      <TransitMonthlyCard
        title="روند ماهانه ارزش مسیر"
        subtitle={`${short(r.from.name)} ← ${short(r.to.name)}`}
        values={r.monthly}
        selectedMonth={p.s.month}
        onSelectMonth={(m) => p.set({ month: m })}
        tone="orange"
      />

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

      <section className="routes-glass-card routes-goods-card" aria-label="کالاهای مسیر">
        <header className="routes-card-head">
          <div className="routes-card-head__text">
            <h3 className="routes-card-title">کالاهای این مسیر</h3>
            <p className="routes-card-sub">تفکیک محموله، شناور و ارزش</p>
          </div>
          <span className="routes-card-unit">میلیارد دلار</span>
        </header>

        <table className="rgoods">
          <thead>
            <tr>
              <th scope="col">کالا</th>
              <th scope="col">شکل محموله</th>
              <th scope="col">شناور</th>
              <th scope="col">ارزش</th>
            </tr>
          </thead>
          <tbody>
            {r.goods.map((g) => (
              <tr key={g.name}>
                <th scope="row">{g.name}</th>
                <td>{g.form}</td>
                <td>{g.vessel}</td>
                <td>{fa1(g.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )

  return { sideCards, bottomCards, bottomMode: 'route' as const }
}
