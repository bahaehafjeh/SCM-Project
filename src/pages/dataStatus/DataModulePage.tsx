import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BarChart3, ShieldCheck } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { routeById } from '../../config/routes'
import { ReadinessQualityView } from './ReadinessQualityView'
import { StatisticalAnalysisView } from './StatisticalAnalysisView'
import './DataStatusPage.css'

export type ModuleViewKind = 'readiness' | 'datasets' | 'analysis'

/**
 * Unified Raw Materials & Warehousing module workspace:
 * - Merges legacy Tabs 1 & 2 into «پوشش و کیفیت داده‌ها»
 * - Keeps «تحلیل‌های آماری» as the second focused view
 */
export function DataModulePage({ activeView }: { activeView: ModuleViewKind }) {
  const navigate = useNavigate()
  const isAnalysis = activeView === 'analysis'
  const route = routeById(
    isAnalysis ? 'rm-analysis' : activeView === 'datasets' ? 'rm-data' : 'rm-overview',
  )

  return (
    <div className="ds-page">
      <PageHeader
        title="مواد اولیه و انبار آنها"
        description="صادرات و واردات محصولات پایه و مواد اولیه، کیفیت مجموعه‌داده‌ها، شکاف‌های انبار و تحلیل‌های آماری"
        crumbs={[{ label: 'پایش وضعیت داده‌ها', to: '/supply-chain' }]}
        currentCrumb={isAnalysis ? 'تحلیل‌های آماری' : 'پوشش و کیفیت داده‌ها'}
        meta={
          <Link to="/supply-chain" className="ds-btn ds-btn--ghost">
            همه حوزه‌های زنجیره تأمین
            <ArrowLeft size={15} aria-hidden="true" />
          </Link>
        }
      />

      <div className="ds-view-switch" role="tablist" aria-label="نمای پایش ماژول مواد اولیه و انبار">
        <button
          type="button"
          role="tab"
          aria-selected={!isAnalysis}
          className={!isAnalysis ? 'is-active' : ''}
          onClick={() => navigate('/supply-chain/raw-materials')}
        >
          <ShieldCheck size={15} aria-hidden="true" />
          پوشش و کیفیت داده‌ها
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isAnalysis}
          className={isAnalysis ? 'is-active' : ''}
          onClick={() => navigate('/supply-chain/raw-materials/analysis')}
        >
          <BarChart3 size={15} aria-hidden="true" />
          تحلیل‌های آماری
        </button>
      </div>

      {isAnalysis ? (
        <StatisticalAnalysisView />
      ) : (
        <ReadinessQualityView
          key={route.id}
          initialMode={activeView === 'datasets' ? 'datasets' : 'requirements'}
        />
      )}
    </div>
  )
}
