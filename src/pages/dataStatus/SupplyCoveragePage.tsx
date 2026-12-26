import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Clock,
  Factory,
  Layers,
  Package,
  Store,
  Truck,
  User,
} from '../../components/ui/icons'
import { routeById } from '../../config/routes'
import type { DataDomainId } from '../../domain/supplyChain'
import { MODULE_HEALTH_CARDS } from '../../data/dataStatus'
import { PageHeader } from '../../components/PageHeader'
import { formatNumber, formatPercent } from '../../lib/format'
import './DataStatusPage.css'

const moduleIcons: Record<DataDomainId, typeof Layers> = {
  'raw-materials-warehousing': Layers,
  industries: Factory,
  packaging: Package,
  distribution: Truck,
  retail: Store,
  consumer: User,
}

const RING_R = 30
const RING_C = 2 * Math.PI * RING_R

export function SupplyCoveragePage() {
  const route = routeById('supply-coverage')
  const navigate = useNavigate()

  const activeCoverageModules = MODULE_HEALTH_CARDS.filter((m) => m.coverage !== null)
  const avgCoverage = Math.round(
    activeCoverageModules.reduce((sum, m) => sum + (m.coverage ?? 0), 0) / activeCoverageModules.length,
  )

  return (
    <div className="ds-page">
      <PageHeader
        title={route.label}
        description="انتخاب هر ماژول برای بررسی نیازمندی‌های داده، شاخص‌های کیفیت و تحلیل‌های آماری در زنجیره تأمین"
        meta={
          <span className="ds-header-summary num">
            میانگین پوشش حوزه‌های فعال: <strong>{formatPercent(avgCoverage)}</strong> ({formatNumber(activeCoverageModules.length)} از{' '}
            {formatNumber(MODULE_HEALTH_CARDS.length)} حوزه)
          </span>
        }
      />

      {/* Module Health Cards */}
      <section className="ds-modules-section" aria-label="حوزه‌های پایش داده">
        <div className="ds-module-grid">
          {MODULE_HEALTH_CARDS.map((mod) => {
            const Icon = moduleIcons[mod.id]
            const isPrimary = Boolean(mod.to)
            const isMissing = mod.coverage === null
            const ringLen = isMissing ? 0 : ((mod.coverage ?? 0) / 100) * RING_C

            const cardContent = (
              <>
                <div className="ds-module-card__visual">
                  <span
                    className={`ds-cov-disc ${isPrimary ? 'is-featured' : ''} ${isMissing ? 'is-missing' : ''}`}
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 72 72" className="ds-cov-ring">
                      <circle cx="36" cy="36" r={RING_R} className="ds-cov-ring__track" />
                      {!isMissing && (
                        <circle
                          cx="36"
                          cy="36"
                          r={RING_R}
                          className="ds-cov-ring__value"
                          style={{ '--len': `${ringLen}`, '--c': `${RING_C}` } as CSSProperties}
                        />
                      )}
                    </svg>
                    <span className="ds-cov-disc__icon">
                      <Icon size={22} strokeWidth={1.75} />
                    </span>
                  </span>

                  <h3 className="ds-module-card__title">
                    <span>{mod.title}</span>
                  </h3>

                  <span
                    className={`ds-cov-pill num ${isPrimary ? 'is-featured' : ''} ${isMissing ? 'is-missing' : ''}`}
                  >
                    {isMissing ? 'بدون داده' : `${formatPercent(mod.coverage!)} پوشش`}
                  </span>
                </div>

                <p className="ds-module-card__desc">{mod.description}</p>

                <div className="ds-module-card__foot num">
                  <span className="ds-module-card__updated">
                    <Clock size={13} aria-hidden="true" />
                    {mod.lastUpdated === '—' ? 'به‌روزرسانی: گردآوری نشده' : `به‌روزرسانی: ${mod.lastUpdated}`}
                  </span>
                  {isPrimary && <ArrowLeft size={14} className="ds-module-card__go" aria-hidden="true" />}
                </div>
              </>
            )

            return (
              <article
                key={mod.id}
                className={`ds-module-card ${isPrimary ? 'ds-module-card--primary' : ''} ${
                  isMissing ? 'ds-module-card--soon' : ''
                }`}
              >
                {isPrimary && mod.to ? (
                  <button
                    type="button"
                    className="ds-module-card__hit"
                    onClick={() => navigate(mod.to!)}
                  >
                    {cardContent}
                  </button>
                ) : (
                  <div className="ds-module-card__hit ds-module-card__hit--static">
                    {cardContent}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}
