import { fa, signed } from '../../lib/industry/format'
import { Arrow } from './parts'

export { PAGE_SIZES, TablePager } from '../../components/ui/TablePager'
export type { PageSize } from '../../components/ui/TablePager'

/** A change in percent inside a table: chevron and signed figure in green or red; flat grey; missing «—» */
export function TableChange({ v }: { v: number | null }) {
  if (v == null) return <span className="ind-muted">—</span>
  if (Math.abs(v) < 0.05) return <span className="ind-muted n">۰٪</span>
  return (
    <span className={`ind-tchg ${v > 0 ? 'is-up' : 'is-down'}`}>
      <Arrow up={v > 0} size={13} />
      <span className="n">{signed(v, 1)}٪</span>
    </span>
  )
}
export const Num = ({ v, d = 0 }: { v: number | null; d?: number }) => (v == null ? <span className="ind-muted">—</span> : <span className="n">{fa(v, d)}</span>)
