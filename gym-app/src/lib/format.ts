import type { Exercise, WSet } from '../types'
import { toUnit, type BestKey, type Unit } from './logic'
export const vn = (n: number, d = 1) => n.toLocaleString('vi-VN', { maximumFractionDigits: d })
export const kgText = (kg: number, u: Unit, d = 2) => `${vn(toUnit(kg, u), d)} ${u}`
export const date = (t: number, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'numeric' }) => new Date(t).toLocaleDateString('vi-VN', o)
export const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n: number) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}` }
export const secs = (s: number) => (s >= 60 && s % 60 === 0 ? `${s / 60} phút` : s > 120 ? `${Math.floor(s / 60)} phút ${s % 60} giây` : `${s} giây`)
export const meters = (m: number) => (m >= 1000 ? `${vn(m / 1000, 2)} km` : `${vn(m, 0)} m`)
/** Ví dụ: 6 hiệp boxing, 18 phút */
export const boxText = (s: { rounds: number; sec: number }) => `${s.rounds} hiệp boxing, ${vn(s.sec / 60)} phút`
export function setText(ex: Exercise, s: WSet, u: Unit) {
  const a: string[] = []
  if (ex.log === 'weight_reps') return `${ex.assisted ? 'hỗ trợ ' : ''}${s.kg == null ? '–' : kgText(s.kg, u)} × ${s.reps ?? '–'}`
  if (ex.log === 'reps') return `${s.reps ?? '–'} lần`
  if (s.kg != null && ex.loadedCarry) a.push(kgText(s.kg, u))
  if (s.meters != null) a.push(meters(s.meters))
  if (s.sec != null) a.push(secs(s.sec))
  return a.join(' · ') || '–'
}
export const range = (a: number, b: number) => (a === b ? `${a}` : `${a}–${b}`)
export const targetText = (unit: string, a: number, b: number) => (unit === 'giây' && a >= 120 ? `${range(Math.round(a / 60), Math.round(b / 60))} phút` : `${range(a, b)} ${unit}`)
export const PRL: Record<BestKey, string> = { e1rm: '1RM ước tính', kg: 'Tạ nặng nhất', reps: 'Nhiều lần nhất', sec: 'Lâu nhất', meters: 'Xa nhất' }
export const prText = (k: BestKey, v: number, u: Unit) => (k === 'e1rm' || k === 'kg' ? kgText(v, u, 1) : k === 'reps' ? `${v} lần` : k === 'sec' ? secs(v) : meters(v))
