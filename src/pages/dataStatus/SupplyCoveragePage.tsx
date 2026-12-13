import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  Factory,
  Layers,
  Network,
  Package,
  Store,
  Truck,
  User,
  Warehouse,
  X,
} from 'lucide-react'
import { routeById } from '../../config/routes'
import type { DataDomainId } from '../../domain/supplyChain'
import { MODULE_HEALTH_CARDS } from '../../data/dataStatus'
import type { ModuleHealthCard } from '../../data/dataStatus'
import { PageHeader } from '../../components/PageHeader'
import { formatNumber, formatPercent } from '../../lib/format'
import { KnowledgeGraphCard } from './KnowledgeGraphCard'
import './DataStatusPage.css'

const moduleIcons: Record<DataDomainId, typeof Layers> = {
  'raw-materials-warehousing': Warehouse,
  industries: Factory,
  packaging: Package,
  distribution: Truck,
  retail: Store,
  consumer: User,
}

const RELATED_MODULE_LINKS: Partial<Record<DataDomainId, { label: string; to: string }>> = {
  industries: { label: 'مشاهده داده‌های منتخب صنایع در داشبورد صنعت', to: '/trade/industry' },
  distribution: { label: 'مشاهده مسیرهای دریایی در نقشه مسیرها', to: '/trade/routes' },
}

export function SupplyCoveragePage() {
  const route = routeById('supply-coverage')
  const navigate = useNavigate()
  const [selectedModuleId, setSelectedModuleId] = useState<DataDomainId | null>(null)
  const [graphExpanded, setGraphExpanded] = useState(false)

  const selectedModule: ModuleHealthCard | null = selectedModuleId
    ? (MODULE_HEALTH_CARDS.find((m) => m.id === selectedModuleId) ?? null)
    : null

  const activeCoverageModules = MODULE_HEALTH_CARDS.filter((m) => m.coverage !== null)
  const avgCoverage = Math.round(
    activeCoverageModules.reduce((sum, m) => sum + (m.coverage ?? 0), 0) / activeCoverageModules.length,
  )

  const handleModuleAction = (mod: ModuleHealthCard) => {
    if (mod.to) {
      navigate(mod.to)
    } else {
      setSelectedModuleId((prev) => (prev === mod.id ? null : mod.id))
    }
  }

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
        <div className="ds-section-head">
          <h2>ماژول‌های پایش داده زنجیره تأمین</h2>
        </div>

        <div className="ds-module-grid">
          {MODULE_HEALTH_CARDS.map((mod) => {
            const Icon = moduleIcons[mod.id]
            const isPrimary = Boolean(mod.to)
            const isSelected = selectedModuleId === mod.id
            const totalReqs = mod.counts.full + mod.counts.partial + mod.counts.missing

            return (
              <article
                key={mod.id}
                className={`ds-module-card ${isPrimary ? 'ds-module-card--primary' : ''} ${
                  mod.state === 'soon' ? 'ds-module-card--soon' : ''
                } ${isSelected ? 'is-selected' : ''}`}
              >
                <button
                  type="button"
                  className="ds-module-card__hit"
                  onClick={() => handleModuleAction(mod)}
                  aria-expanded={!isPrimary ? isSelected : undefined}
                >
                  <div className="ds-module-card__head">
                    <span className="ds-module-card__icon">
                      <Icon size={19} aria-hidden="true" />
                    </span>
                    <div className="ds-module-card__titles">
                      <h3>{mod.title}</h3>
                    </div>
                    <span className="ds-module-card__go" aria-hidden="true">
                      <ArrowLeft size={16} />
                    </span>
                  </div>

                  <p className="ds-module-card__desc">{mod.description}</p>

                  <div className="ds-module-card__progress">
                    <div className="ds-module-card__progress-row">
                      <span>پوشش نیازمندی‌ها</span>
                      <strong className="num">
                        {mod.coverage !== null ? formatPercent(mod.coverage) : 'به‌زودی'}
                      </strong>
                    </div>
                    <div className="ds-progress-track" aria-hidden="true">
                      <span
                        className={`ds-progress-fill ${mod.state === 'active' ? 'is-primary' : ''}`}
                        style={{ width: `${mod.coverage ?? 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="ds-module-card__meta num">
                    {mod.state === 'active' ? (
                      <>
                        <span>{formatNumber(mod.counts.full)} کامل</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatNumber(mod.counts.partial)} جزئی</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatNumber(mod.counts.missing)} مفقود</span>
                      </>
                    ) : (
                      <span>{formatNumber(totalReqs)} نیازمندی پایش</span>
                    )}
                  </div>

                  <div className="ds-module-card__foot num">
                    <span className="ds-module-card__updated">
                      <Clock size={13} aria-hidden="true" />
                      به‌روزرسانی: {mod.lastUpdated}
                    </span>
                  </div>
                </button>
              </article>
            )
          })}
        </div>

        {/* Inline Inspector Drawer for Partially Covered / Pending Modules */}
        {selectedModule && !selectedModule.to && (
          <div className="ds-panel ds-module-preview" role="region" aria-label={`جزئیات حوزه ${selectedModule.title}`}>
            <div className="ds-module-preview__head">
              <div>
                <span className="ds-module-preview__kicker">
                  پیش‌نمایش وضعیت گردآوری داده
                </span>
                <h3>{selectedModule.title}</h3>
                <p>{selectedModule.description}</p>
              </div>
              <button
                type="button"
                className="ds-btn ds-btn--ghost"
                onClick={() => setSelectedModuleId(null)}
                aria-label="بستن پیش‌نمایش"
              >
                <X size={15} aria-hidden="true" />
                بستن
              </button>
            </div>

            <div className="ds-module-preview__cols">
              <div>
                <h4>خلأهای کلیدی داده در این مرحله</h4>
                <ul className="ds-plain-list">
                  {selectedModule.gaps.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4>منابع برنامه‌ریزی‌شده برای تکمیل پوشش</h4>
                <ul className="ds-plain-list">
                  {selectedModule.plannedSources.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="ds-module-preview__foot">
              <span className="ds-meta-inline num">
                پوشش فعلی: {selectedModule.coverage !== null ? formatPercent(selectedModule.coverage) : 'در انتظار گردآوری'}
              </span>
              <div className="ds-module-preview__actions">
                {RELATED_MODULE_LINKS[selectedModule.id] && (
                  <Link to={RELATED_MODULE_LINKS[selectedModule.id]!.to} className="ds-btn ds-btn--outline">
                    {RELATED_MODULE_LINKS[selectedModule.id]!.label}
                    <ArrowLeft size={14} aria-hidden="true" />
                  </Link>
                )}
                <Link to="/supply-chain/raw-materials" className="ds-btn ds-btn--primary">
                  بررسی ماژول فعال (مواد اولیه و انبار)
                  <ArrowLeft size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. Collapsible Knowledge Graph Banner & Interactive Canvas */}
      <section className="ds-kg-banner-wrap" aria-label="گراف دانش زنجیره تأمین">
        {!graphExpanded ? (
          <div className="ds-panel ds-kg-banner">
            <div className="ds-kg-banner__info">
              <span className="ds-kg-banner__icon">
                <Network size={20} aria-hidden="true" />
              </span>
              <div>
                <h2>گراف دانش زنجیره تأمین</h2>
                <p className="num">
                  ۱۲ نوع گره و ۲۵ رابطه میان کشورها، کالاها، بنادر، مسیرها و گلوگاه‌ها · ساختار تعریف‌شده پایگاه دانش
                </p>
              </div>
            </div>
            <div className="ds-kg-banner__actions">
              <button
                type="button"
                className="ds-btn ds-btn--primary"
                onClick={() => setGraphExpanded(true)}
              >
                <Database size={15} aria-hidden="true" />
                نمایش گراف تعاملی
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              <Link to="/data/graph" className="ds-btn ds-btn--outline">
                باز کردن در صفحه مستقل
                <ArrowLeft size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="ds-kg-expanded-wrap">
            <div className="ds-kg-collapse-bar">
              <button type="button" className="ds-btn ds-btn--ghost" onClick={() => setGraphExpanded(false)}>
                <ChevronUp size={15} aria-hidden="true" />
                جمع کردن گراف دانش
              </button>
            </div>
            <KnowledgeGraphCard onClose={() => setGraphExpanded(false)} />
          </div>
        )}
      </section>
    </div>
  )
}
