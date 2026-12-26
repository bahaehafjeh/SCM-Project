import type { CalcBasis } from '../../data/tradeFlows'
import { fa, fa1 } from '../routes/format'

export const CHOROPLETH_STEPS = [
  { min: 50, color: '#1d3173', label: '۱۰۰٪' },
  { min: 20, color: '#375dd9', label: '۵۰' },
  { min: 10, color: '#5c82ff', label: '۲۰' },
  { min: 5, color: '#9ab4ff', label: '۱۰' },
  { min: 1, color: '#c7d7fe', label: '۵' },
  { min: 0.000001, color: '#e6eeff', label: '۱' },
] as const

export const CHOROPLETH_STEPS_WEIGHT = [
  { min: 50, color: '#912400', label: '۱۰۰٪' },
  { min: 20, color: '#d93600', label: '۵۰' },
  { min: 10, color: '#ff622e', label: '۲۰' },
  { min: 5, color: '#ff875e', label: '۱۰' },
  { min: 1, color: '#ffad91', label: '۵' },
  { min: 0.000001, color: '#ffece6', label: '۱' },
] as const

export const CHOROPLETH_STEPS_DARK = [
  { min: 50, color: '#60a5fa', label: '۱۰۰٪' },
  { min: 20, color: '#3b82f6', label: '۵۰' },
  { min: 10, color: '#2563eb', label: '۲۰' },
  { min: 5, color: '#1d4ed8', label: '۱۰' },
  { min: 1, color: '#1e3a8a', label: '۵' },
  { min: 0.000001, color: '#172554', label: '۱' },
] as const

export const CHOROPLETH_STEPS_WEIGHT_DARK = [
  { min: 50, color: '#fb923c', label: '۱۰۰٪' },
  { min: 20, color: '#f97316', label: '۵۰' },
  { min: 10, color: '#ea580c', label: '۲۰' },
  { min: 5, color: '#c2410c', label: '۱۰' },
  { min: 1, color: '#7c2d12', label: '۵' },
  { min: 0.000001, color: '#431407', label: '۱' },
] as const

export const NO_DATA_COLOR = '#f4f6f9'
export const NO_DATA_COLOR_DARK = '#161f2b'

export function choroplethStepsFor(basis: CalcBasis, dark = false) {
  if (dark) return basis === 'weight' ? CHOROPLETH_STEPS_WEIGHT_DARK : CHOROPLETH_STEPS_DARK
  return basis === 'weight' ? CHOROPLETH_STEPS_WEIGHT : CHOROPLETH_STEPS
}

export function shareColor(sharePct: number, basis: CalcBasis = 'value', dark = false): string {
  const steps = choroplethStepsFor(basis, dark)
  if (sharePct >= 50) return steps[0].color
  if (sharePct >= 20) return steps[1].color
  if (sharePct >= 10) return steps[2].color
  if (sharePct >= 5) return steps[3].color
  if (sharePct >= 1) return steps[4].color
  if (sharePct > 0) return steps[5].color
  return dark ? NO_DATA_COLOR_DARK : NO_DATA_COLOR
}

export function formatUsd(usd: number): { value: string; unit: string; compact: string } {
  const abs = Math.abs(usd)
  if (abs >= 1e9) {
    const n = fa1(Math.round((usd / 1e9) * 100) / 100)
    return { value: n, unit: 'میلیارد دلار', compact: `${n} م‌د` }
  }
  if (abs >= 1e6) {
    const n = fa1(Math.round((usd / 1e6) * 100) / 100)
    return { value: n, unit: 'میلیون دلار', compact: `${n} م‌دلار` }
  }
  if (abs >= 1e3) {
    const n = (usd / 1e3).toLocaleString('fa-IR', { maximumFractionDigits: 2 })
    return { value: n, unit: 'هزار دلار', compact: `${n} هزار دلار` }
  }
  const n = Math.round(usd).toLocaleString('fa-IR')
  return { value: n, unit: 'دلار', compact: `${n} دلار` }
}

export function formatWeight(tonnes: number): { value: string; unit: string; compact: string } {
  const abs = Math.abs(tonnes)
  if (abs >= 1e6) {
    const n = fa1(Math.round((tonnes / 1e6) * 100) / 100)
    return { value: n, unit: 'میلیون تن', compact: `${n} م‌تن` }
  }
  if (abs >= 1e3) {
    const n = (tonnes / 1e3).toLocaleString('fa-IR', { maximumFractionDigits: 1 })
    return { value: n, unit: 'هزار تن', compact: `${n} هزار تن` }
  }
  const n = tonnes.toLocaleString('fa-IR', { maximumFractionDigits: 2 })
  return { value: n, unit: 'تن', compact: `${n} تن` }
}

export function formatShare(pct: number): string {
  if (pct <= 0) return '۰٪'
  if (pct < 0.001) return `${pct.toLocaleString('fa-IR', { maximumSignificantDigits: 3 })}٪`
  if (pct < 0.1) return `${pct.toLocaleString('fa-IR', { maximumFractionDigits: 3 })}٪`
  return `${pct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`
}

const MONTH_NAME: Record<string, string> = {
  '01': 'ژانویه',
  '02': 'فوریه',
  '03': 'مارس',
  '04': 'آوریل',
  '05': 'مه',
  '06': 'ژوئن',
  '07': 'ژوئیه',
  '08': 'اوت',
  '09': 'سپتامبر',
  '10': 'اکتبر',
  '11': 'نوامبر',
  '12': 'دسامبر',
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
const toFaDigits = (s: string) => s.replace(/\d/g, (d) => FA_DIGITS[Number(d)])

export function shortMonthFa(ym: string): string {
  if (!ym.includes('-')) return toFaDigits(ym)
  const [y, m] = ym.split('-')
  const shortY = fa(Number(y.slice(-2)))
  return `${MONTH_NAME[m] ?? m} ${shortY}`
}

export function fullMonthFa(ym: string): string {
  if (!ym.includes('-')) return `سال ${toFaDigits(ym)}`
  const [y, m] = ym.split('-')
  return `${MONTH_NAME[m] ?? m} ${toFaDigits(y)}`
}

export function numericMonthFa(ym: string): string {
  if (!ym.includes('-')) return toFaDigits(ym)
  const [y, m] = ym.split('-')
  return `${toFaDigits(y.slice(-2))}/${toFaDigits(m ?? '')}`
}
