import type { Workout } from '../types'
import { isBoxing, mainSets } from './logic'

// ───── Ký hiệu combo ─────
/** short: chữ trên ô combo · name: tên đòn · say: lời gọi · ex: bài hướng dẫn */
export const TOKENS: Record<string, { short: string; name: string; say: string; ex: string }> = {
  '1': { short: '1', name: 'Jab', say: 'một', ex: 'boxing-jab' }, '2': { short: '2', name: 'Cross', say: 'hai', ex: 'boxing-cross' },
  '3': { short: '3', name: 'Hook tay trước', say: 'ba', ex: 'boxing-lead-hook' }, '4': { short: '4', name: 'Hook tay sau', say: 'bốn', ex: 'boxing-rear-hook' },
  '5': { short: '5', name: 'Uppercut tay trước', say: 'năm', ex: 'boxing-lead-uppercut' }, '6': { short: '6', name: 'Uppercut tay sau', say: 'sáu', ex: 'boxing-rear-uppercut' },
  '1b': { short: '1 thân', name: 'Jab vào thân', say: 'một thân', ex: 'boxing-jab-body' }, '2b': { short: '2 thân', name: 'Cross vào thân', say: 'hai thân', ex: 'boxing-cross-body' }, '3b': { short: '3 thân', name: 'Hook thân tay trước', say: 'ba thân', ex: 'boxing-lead-hook-body' },
  sr: { short: 'Slip', name: 'Slip sang bên tay sau', say: 'né', ex: 'boxing-slip-rear' }, sl: { short: 'Slip', name: 'Slip sang bên tay trước', say: 'né', ex: 'boxing-slip-lead' },
  ro: { short: 'Lặn', name: 'Lặn né hook', say: 'lặn', ex: 'boxing-roll' }, pu: { short: 'Ngả', name: 'Ngả né', say: 'ngả', ex: 'boxing-pull' },
  in: { short: 'Vào', name: 'Bước vào', say: 'vào', ex: 'boxing-step' }, out: { short: 'Ra', name: 'Lùi ra', say: 'ra', ex: 'boxing-step' },
}
export const comboSay = (seq: string[]) => seq.map(t => TOKENS[t].say).join(', ')
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
/** Combo thứ mấy trong danh sách n combo được gọi ở giây `at` của hiệp. Im lặng 2 giây đầu và 4 giây cuối. */
export function callAt(at: number, total: number, gap: number, round: number, n: number): { key: number; pick: number } | null {
  if (!n || at < 2 || total - at < 4) return null
  const key = Math.floor((at - 2) / gap); let k = Math.min(3, Math.max(1, n - 1)); while (gcd(k, n) > 1) k++
  return { key, pick: (round * 2 + key * k) % n }
}

// ───── Đồng hồ hiệp: mọi pha tính từ số mili giây đã chạy, nên trang bị treo rồi mở lại vẫn đúng ─────
export const PREP = 10, WARN = 10, MIN_ROUND = 10
export interface Plan { prep: number; works: number[]; rests: number[] }
export interface Phase { phase: 'prep' | 'work' | 'rest' | 'done'; round: number; left: number; total: number }
export const mkPlan = (works: number[], rest: number): Plan => ({ prep: PREP, works, rests: works.slice(1).map(() => rest) })
function* phases(p: Plan): Generator<{ phase: 'prep' | 'work' | 'rest'; round: number; total: number }> {
  yield { phase: 'prep', round: 0, total: p.prep }
  for (let i = 0; i < p.works.length; i++) { yield { phase: 'work', round: i, total: p.works[i] }; if (i < p.rests.length) yield { phase: 'rest', round: i, total: p.rests[i] } }
}
export function phaseAt(p: Plan, ms: number): Phase {
  let t = ms / 1000
  for (const x of phases(p)) { if (t < x.total - 1e-6) return { ...x, left: x.total - t }; t -= x.total }
  return { phase: 'done', round: p.works.length - 1, left: 0, total: 0 }
}
/** Số hiệp đã hết giờ */
export function finished(p: Plan, ms: number) {
  let t = ms / 1000, n = 0
  for (const x of phases(p)) { if (t < x.total - 1e-6) break; t -= x.total; if (x.phase === 'work') n++ }
  return n
}
/** Kết thúc pha đang chạy ngay lúc này: hiệp giữ số giây thật đã đấm, giờ nghỉ và chuẩn bị bị cắt. */
export function cutPhase(p: Plan, ms: number): Plan {
  const c = phaseAt(p, ms), spent = c.total - c.left, at = (a: number[]) => a.map((x, i) => (i === c.round ? spent : x))
  return c.phase === 'prep' ? { ...p, prep: spent } : c.phase === 'work' ? { ...p, works: at(p.works) } : c.phase === 'rest' ? { ...p, rests: at(p.rests) } : p
}

// ───── Thống kê ─────
export function boxingStats(ws: Workout[]) {
  const s = { rounds: 0, sec: 0 }
  for (const w of ws) for (const e of w.entries) if (isBoxing(e)) for (const x of mainSets(e)) { s.rounds++; s.sec += x.sec ?? 0 }
  return s
}
