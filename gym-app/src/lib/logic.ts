import type { Difficulty, Exercise, Goal, Gym, Program, ProgramDay, ProgramItem, RecoveryOverride, Settings, WEntry, WSet, Workout } from '../types'
import { LOWER, MUSCLE_TO_V, VGROUP_IDS, type VGroup } from './labels'
import { allExercises, available, COMMON, getEx, hasEx } from './data'

export const uid = () => crypto.randomUUID()
export const DAY = 86_400_000
export const LB = 2.2046226218
export type Unit = 'kg' | 'lb'
export const r2 = (n: number) => Math.round(n * 100) / 100
export const toUnit = (kg: number, u: Unit) => (u === 'lb' ? r2(kg * LB) : r2(kg))
export const fromUnit = (v: number, u: Unit) => (u === 'lb' ? v / LB : v)
const q = (n: number) => Math.round(n * 4) / 4

// ───── Khối lượng, 1RM, kỷ lục ─────
/** Epley. Một lần duy nhất thì 1RM chính là mức tạ đó. */
export const epley = (kg: number, reps: number) => (reps <= 0 ? 0 : reps === 1 ? kg : kg * (1 + reps / 30))
export const isWorking = (s: WSet) => s.done && s.type !== 'warmup'
export const mainSets = (e: WEntry) => (e.section === 'main' ? e.sets.filter(isWorking) : [])
export const setVolume = (ex: Exercise, s: WSet) => (ex.log === 'weight_reps' && !ex.assisted ? (s.kg ?? 0) * (s.reps ?? 0) * ex.volumeFactor : 0)
export const workoutVolume = (w: Workout) => w.entries.reduce((t, e) => { const ex = getEx(e.exerciseId); return t + mainSets(e).reduce((a, s) => a + setVolume(ex, s), 0) }, 0)
/** Số hiệp tập tạ. Hiệp boxing đếm riêng bằng `boxingStats`. */
export const isBoxing = (e: WEntry) => getEx(e.exerciseId).type === 'boxing'
export const workoutSets = (w: Workout) => w.entries.reduce((t, e) => t + (isBoxing(e) ? 0 : mainSets(e).length), 0)

export interface Best { e1rm: number; kg: number; reps: number; sec: number; meters: number }
export type BestKey = keyof Best
/** 1RM ước tính chỉ dùng hiệp 1–12 lần vì công thức lệch nhiều khi số lần cao. */
export function setBest(ex: Exercise, s: WSet): Partial<Best> {
  if (!isWorking(s) || ex.type === 'boxing') return {}
  if (ex.log === 'weight_reps') {
    const kg = s.kg ?? 0, reps = s.reps ?? 0
    if (reps <= 0) return {}
    if (ex.assisted) return {}
    return { kg, ...(reps <= 12 && kg > 0 ? { e1rm: epley(kg, reps) } : {}) }
  }
  if (ex.log === 'reps') return { reps: s.reps ?? 0 }
  if (ex.log === 'time') return { sec: s.sec ?? 0 }
  return { meters: s.meters ?? 0, ...(ex.loadedCarry ? { kg: s.kg ?? 0 } : { sec: s.sec ?? 0 }) }
}
export interface PR { exerciseId: string; key: BestKey; value: number; at: number; workoutId: string; kg: number | null; reps: number | null }
export const byTime = (a: Workout, b: Workout) => a.startedAt - b.startedAt
/** Kỷ lục hiện tại của từng bài. Lần ghi đầu tiên là mốc ban đầu. */
export function computePRs(workouts: Workout[]) {
  const best = new Map<string, Partial<Record<BestKey, PR>>>()
  const events: PR[] = []
  for (const w of [...workouts].sort(byTime)) for (const e of w.entries) {
    const ex = getEx(e.exerciseId); const had = best.has(ex.id); const b = best.get(ex.id) ?? {}
    const fresh: Partial<Record<BestKey, PR>> = {}
    for (const s of mainSets(e)) for (const [k, v] of Object.entries(setBest(ex, s)) as [BestKey, number][]) {
      if (v > 0 && v > (b[k]?.value ?? 0) + 1e-6) { const pr = { exerciseId: ex.id, key: k, value: v, at: w.startedAt, workoutId: w.id, kg: s.kg, reps: s.reps }; b[k] = pr; fresh[k] = pr }
    }
    if (Object.keys(b).length) best.set(ex.id, b)
    if (had) events.push(...Object.values(fresh))
  }
  return { best, events }
}

// ───── Lịch sử ─────
export function lastEntry(workouts: Workout[], exerciseId: string): { entry: WEntry; workout: Workout } | null {
  for (const w of [...workouts].filter(w => w.status === 'done').sort((a, b) => b.startedAt - a.startedAt)) {
    const entry = w.entries.find(e => e.exerciseId === exerciseId && e.sets.some(s => s.done && s.type !== 'warmup'))
    if (entry) return { entry, workout: w }
  }
  return null
}
export const isLower = (ex: Exercise) => { const v = MUSCLE_TO_V[ex.primary[0]]; return v ? LOWER.includes(v) : ex.pattern === 'squat' || ex.pattern === 'hinge' }

// ───── Mức tạ có trong phòng gym (tính theo đơn vị hiển thị để bánh lb không bị lẻ) ─────
export type LoadKind = 'barbell' | 'dumbbell' | 'kettlebell' | 'plate' | 'stack'
export function loadKind(ex: Exercise): LoadKind {
  const e = ex.equipment
  if (e.some(x => ['barbell', 'ez_bar', 'trap_bar', 'smith'].includes(x))) return 'barbell'
  if (e.includes('dumbbell')) return 'dumbbell'
  if (e.includes('kettlebell')) return 'kettlebell'
  if (e.includes('plates')) return 'plate'
  return 'stack'
}
export const barWeight = (ex: Exercise, gym: Gym) => (ex.equipment.includes('ez_bar') ? 10 : ex.equipment.includes('trap_bar') ? 25 : ex.equipment.includes('smith') ? 0 : gym.barKg)
const MAX = 1000
/** Ít bánh nhất để đạt từng mức một bên, lưới 0,25. */
function plateTable(plates: number[], limit: number) {
  const n = Math.round(Math.min(limit, MAX) * 4), best = new Int32Array(n + 1).fill(-1), from = new Int32Array(n + 1)
  best[0] = 0
  const ps = [...new Set(plates.map(p => Math.round(p * 4)))].filter(p => p > 0)
  for (let i = 1; i <= n; i++) for (const p of ps) if (i >= p && best[i - p] >= 0 && (best[i] < 0 || best[i - p] + 1 < best[i])) { best[i] = best[i - p] + 1; from[i] = p }
  return { best, from, n }
}
export function calcPlates(total: number, bar: number, plates: number[]) {
  const side = (total - bar) / 2
  if (side < 0) return { perSide: [] as number[], total: bar, exact: false }
  const t = plateTable(plates, side)
  let i = Math.min(t.n, Math.floor(side * 4 + 1e-6)); while (i > 0 && t.best[i] < 0) i--
  const got = i / 4, perSide: number[] = []
  while (i > 0) { perSide.push(t.from[i] / 4); i -= t.from[i] }
  return { perSide: perSide.sort((a, b) => b - a), total: r2(bar + got * 2), exact: Math.abs(got - side) < 1e-6 }
}
/** Danh sách mức tạ lắp được, theo đơn vị hiển thị, tăng dần. */
export function loads(ex: Exercise, gym: Gym, unit: Unit, upTo: number): number[] {
  const u = (kg: number) => q(toUnit(kg, unit)), limit = Math.max(upTo * 1.5, upTo + 50)
  const k = loadKind(ex)
  if (k === 'dumbbell') return [...new Set(gym.dumbbells.map(u))].sort((a, b) => a - b)
  if (k === 'kettlebell') return [...new Set(gym.kettlebells.map(u))].sort((a, b) => a - b)
  if (k === 'plate') return [...new Set(gym.plates.map(u))].sort((a, b) => a - b)
  if (k === 'barbell') {
    const bar = u(barWeight(ex, gym)), t = plateTable(gym.plates.map(u), Math.max(0, (limit - bar) / 2)), out: number[] = []
    for (let i = 0; i <= t.n; i++) if (t.best[i] >= 0) out.push(bar + i / 2)
    return out
  }
  const step = u(gym.stackStep) || 5; const out: number[] = []
  for (let v = step; v <= limit; v = r2(v + step)) out.push(v)
  return out
}
export function roundLoad(ex: Exercise, gym: Gym, unit: Unit, kg: number, mode: 'nearest' | 'down' | 'up' = 'nearest') {
  const v = toUnit(kg, unit), ls = loads(ex, gym, unit, v)
  if (!ls.length) return kg
  let c: number | undefined
  if (mode === 'down') c = [...ls].reverse().find(l => l <= v + 1e-6) ?? ls[0]
  else if (mode === 'up') c = ls.find(l => l >= v - 1e-6) ?? ls[ls.length - 1]
  else c = ls.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) - 1e-6 ? b : a))
  return fromUnit(c, unit)
}

// ───── Gợi ý tăng tạ ─────
export interface Suggestion { kind: 'weight' | 'reps' | 'time' | 'harder' | 'hold' | 'down'; text: string; kg?: number; reps?: number; sec?: number; exerciseId?: string }
/** Các lần ghi gần nhất của một bài, mới nhất trước. Buổi giảm tải không tính vì cố ý tập nhẹ. */
export function recentEntries(history: Workout[], exerciseId: string, n = 2): WEntry[] {
  return [...history].filter(w => w.status === 'done' && !w.deload).sort((a, b) => b.startedAt - a.startedAt).flatMap(w => w.entries.filter(e => e.exerciseId === exerciseId && e.section === 'main' && e.sets.some(isWorking)).slice(0, 1)).slice(0, n)
}
const plain = (e: WEntry) => e.sets.filter(s => s.done && (s.type === 'normal' || s.type === 'failure'))
/** Hai buổi liền đạt trần mới tăng một nấc nhỏ nhất, hai buổi liền dưới sàn thì giữ hoặc giảm 5–10%. */
export function suggestNext(recent: WEntry[], gym: Gym, unit: Unit): Suggestion | null {
  const [last, prev] = recent; if (!last || last.section !== 'main') return null
  const ex = getEx(last.exerciseId), sets = plain(last); if (!sets.length || ex.log === 'distance' || ex.type === 'boxing') return null
  const time = ex.log === 'time', lo = last.repMin, hi = last.repMax, val = (s: WSet) => (time ? s.sec : s.reps) ?? 0, low = Math.min(...sets.map(val)), word = time ? 'giây' : 'lần'
  const load = (e: WEntry) => { const k = plain(e).map(s => s.kg ?? 0); return ex.assisted ? Math.min(...k) : Math.max(...k) }, cur = load(last), u = (kg: number) => `${toUnit(kg, unit).toLocaleString('vi-VN')} ${unit}`
  const weighted = ex.log === 'weight_reps', P = prev ? plain(prev) : []
  // Chỉ nối chuỗi khi buổi trước nặng ít nhất bằng buổi này, để vừa tăng tạ xong không bị giục tăng tiếp
  const sameUp = P.length > 0 && (!weighted || (ex.assisted ? load(prev) <= cur + 0.01 : load(prev) >= cur - 0.01)), sameDown = P.length > 0 && (!weighted || (ex.assisted ? load(prev) >= cur - 0.01 : load(prev) <= cur + 0.01))
  const hit = low >= hi, hit2 = hit && sameUp && P.every(s => val(s) >= hi), miss = low < lo, miss2 = miss && sameDown && P.some(s => val(s) < prev.repMin)
  const more = (n: number) => (time ? { sec: n } : { reps: n }), keep = weighted ? { kg: cur } : {}
  const ls = weighted ? loads(ex, gym, unit, toUnit(cur, unit) + 10).map(v => fromUnit(v, unit)) : []
  if (hit2) {
    const why = `Hai buổi liền đạt ${hi} ${word} ở mọi hiệp.`
    if (!weighted) {
      if (ex.harder && hasEx(ex.harder) && available(getEx(ex.harder), gym)) return { kind: 'harder', exerciseId: ex.harder, text: `${why} Thử bài khó hơn: ${getEx(ex.harder).name}.` }
      return time ? { kind: 'time', sec: hi + 5, text: `${why} Thử thêm 5 giây.` } : { kind: 'reps', reps: hi + 2, text: `${why} Thử thêm 2 lần mỗi hiệp.` }
    }
    const k = loadKind(ex), inc = (unit === 'lb' ? { barbell: 5 / LB, dumbbell: 2 / LB } : { barbell: 2.5, dumbbell: 1 })[k as 'barbell' | 'dumbbell'] ?? 0
    if (ex.assisted) { const n = [0, ...ls].reverse().find(v => v < cur - 0.01); if (n != null) return { kind: 'weight', kg: n, reps: lo, text: `${why} Giảm hỗ trợ xuống ${u(n)}.` } }
    else { const n = ls.find(v => v > cur + 0.01 && v >= cur + inc - 0.06) ?? ls.find(v => v > cur + 0.01); if (n != null) return { kind: 'weight', kg: n, reps: lo, text: `${why} Tăng một nấc lên ${u(n)}.` } }
    return { kind: 'reps', ...keep, reps: hi + 2, text: `${why} Đã ở mức tạ cuối của phòng gym, thử thêm 2 lần mỗi hiệp.` }
  }
  if (hit) return { kind: 'hold', ...keep, ...more(hi), text: `Lần trước đạt ${hi} ${word} ở mọi hiệp. Lặp lại thêm một buổi rồi mới tăng.` }
  if (miss2 && weighted) {
    const n = ex.assisted ? ls.find(v => v > cur + 0.01) : [...ls].reverse().find(v => v <= cur * 0.95 + 0.01 && v >= cur * 0.9 - 0.01)
    const why = `Hai buổi liền có hiệp dưới ${lo} lần.`
    return n != null ? { kind: 'down', kg: n, reps: lo, text: ex.assisted ? `${why} Thêm hỗ trợ lên ${u(n)}.` : `${why} Giảm còn ${u(n)} để đủ số lần.` } : { kind: 'hold', kg: cur, reps: lo, text: `${why} Giữ ${u(cur)}, nghỉ dài hơn một chút giữa các hiệp.` }
  }
  if (miss) return { kind: 'hold', ...keep, ...more(lo), text: `Lần trước có hiệp dưới ${lo} ${word}. Giữ nguyên, cố đạt từ ${lo} ${word} ở mọi hiệp.` }
  const n = Math.min(hi, low + (time ? 5 : 1)); return { kind: 'hold', ...keep, ...more(n), text: `Hiệp thấp nhất lần trước là ${low} ${word}. ${weighted ? 'Giữ mức tạ, t' : 'T'}hêm dần tới ${hi} ${word}.` }
}

// ───── Khởi động ─────
export function warmupSets(ex: Exercise, gym: Gym, unit: Unit, workKg: number) {
  const bar = loadKind(ex) === 'barbell' ? barWeight(ex, gym) : 0
  const plan: { pct: number; reps: number }[] = [{ pct: 0, reps: 10 }, { pct: 0.5, reps: 8 }, { pct: 0.7, reps: 5 }, { pct: 0.85, reps: 2 }]
  const out: { kg: number; reps: number; pct: number }[] = []
  for (const p of plan) {
    if (p.pct === 0 && !bar) continue
    const kg = p.pct === 0 ? bar : roundLoad(ex, gym, unit, workKg * p.pct, 'down')
    if (kg >= workKg - 1e-6 || (out.length && kg <= out[out.length - 1].kg + 1e-6) || (p.pct > 0 && kg < bar)) continue
    out.push({ kg, reps: p.reps, pct: Math.round((kg / workKg) * 100) })
  }
  return out
}

// ───── Thay bài ─────
/** Hàm chọn bài dùng chung cho buổi tập, giáo án và trang bài tập: cùng cơ chính, rồi cùng kiểu chuyển động, rồi độ khó hợp trình độ. */
export function substitutes(ex: Exercise, gym: Gym | undefined, exclude: string[], n = 4, o: { level?: Difficulty; easier?: boolean } = {}): Exercise[] {
  const score = (c: Exercise) => {
    let s = 0
    const i = ex.alternatives.indexOf(c.id); if (i >= 0) s += 60 - i * 5
    s += c.primary.filter(m => ex.primary.includes(m)).length * 30
    if (c.primary.some(m => ex.primary.some(p => MUSCLE_TO_V[p] && MUSCLE_TO_V[p] === MUSCLE_TO_V[m]))) s += 20
    if (c.type === ex.type) s += 12
    if (c.pattern === ex.pattern) s += 40
    if (c.log === ex.log) s += 6
    s -= Math.abs(c.difficulty - ex.difficulty) * 6
    if (c.needsCoach && !ex.needsCoach) s -= 60
    if (o.level && c.difficulty > Math.max(o.level, ex.difficulty)) s -= 30
    return s
  }
  const V = (m: Exercise['primary'][number]) => MUSCLE_TO_V[m]
  const fam = (t: string) => (t === 'mobility' || t === 'stretch' ? 'prep' : t === 'cardio' || t === 'boxing' ? t : 'strength')
  // Ưu tiên cùng cơ chính; thiếu thì lấy bài có cơ đó là cơ phụ; cuối cùng là bài cùng loại.
  const tier = (c: Exercise) => (c.primary.some(m => ex.primary.includes(m) || (V(m) && ex.primary.some(p => V(p) === V(m)))) ? 0
    : ex.alternatives.includes(c.id) || c.secondary.some(m => ex.primary.includes(m) || (V(m) && ex.primary.some(p => V(p) === V(m)))) ? 1 : fam(ex.type) === 'strength' && ex.primary.some(V) ? 9 : 2)
  return allExercises().filter(c => c.id !== ex.id && !exclude.includes(c.id) && available(c, gym) && (!o.easier || c.difficulty < ex.difficulty) && (fam(c.type) === fam(ex.type) || (!ex.primary.some(V) && ex.alternatives.includes(c.id))))
    .map(c => ({ c, t: tier(c), s: score(c) })).filter(x => x.t < (o.easier ? 1 : 9)).sort((a, b) => a.t - b.t || b.s - a.s).slice(0, n).map(x => x.c)
}

// ───── Tuần ─────
export function weekStart(t: number) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime() }
export function addWeeks(t: number, n: number) { const d = new Date(t); d.setDate(d.getDate() + n * 7); return d.getTime() }
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export function weekStreak(workouts: Workout[], now = Date.now()) {
  const weeks = new Set(workouts.map(w => weekStart(w.startedAt)))
  let c = weekStart(now), n = 0
  if (!weeks.has(c)) c = addWeeks(c, -1)
  while (weeks.has(c)) { n++; c = addWeeks(c, -1) }
  return n
}
/** Cơ chính tính 1 hiệp, cơ phụ tính 0,5 hiệp. Cardio và boxing không tính vào số hiệp nhóm cơ. */
export const setCredit = (ex: Exercise): Partial<Record<VGroup, number>> => (['mobility', 'stretch', 'cardio', 'boxing'].includes(ex.type) ? {} : muscleCredit(ex))
function muscleCredit(ex: Exercise) {
  const out: Partial<Record<VGroup, number>> = {}
  for (const m of ex.secondary) { const v = MUSCLE_TO_V[m]; if (v) out[v] = 0.5 }
  for (const m of ex.primary) { const v = MUSCLE_TO_V[m]; if (v) out[v] = 1 }
  return out
}
export function setsPerGroup(workouts: Workout[], from: number, to: number) {
  const out = Object.fromEntries(VGROUP_IDS.map(v => [v, 0])) as Record<VGroup, number>
  for (const w of workouts) if (w.startedAt >= from && w.startedAt < to) for (const e of w.entries) {
    const n = mainSets(e).length; if (!n) continue
    for (const [v, c] of Object.entries(setCredit(getEx(e.exerciseId))) as [VGroup, number][]) out[v] += n * c
  }
  return out
}
export const weekSets = (ws: Workout[], now = Date.now()) => setsPerGroup(ws, weekStart(now), addWeeks(weekStart(now), 1))
const SMALL: VGroup[] = ['biceps', 'triceps', 'forearms', 'hips', 'calves', 'core']
/** Số hiệp mỗi tuần nên tập theo mục tiêu: [nhóm cơ lớn, nhóm cơ nhỏ]. Mốc tham khảo chung, không phải chỉ định. */
export const WEEKLY: Record<Goal, [[number, number], [number, number]]> = { muscle: [[10, 20], [6, 14]], strength: [[8, 15], [4, 10]], fatloss: [[8, 15], [4, 10]], health: [[4, 10], [2, 8]] }
export function volumeLevel(v: VGroup, n: number, goal: Goal): { level: 'low' | 'mid' | 'high'; label: string; lo: number; hi: number } {
  const [lo, hi] = WEEKLY[goal][SMALL.includes(v) ? 1 : 0]
  return n < lo ? { level: 'low', label: 'Thấp', lo, hi } : n <= hi ? { level: 'mid', label: 'Vừa', lo, hi } : { level: 'high', label: 'Cao', lo, hi }
}
export function balance(workouts: Workout[], from: number) {
  const o = { push: 0, pull: 0, upper: 0, lower: 0 }
  for (const w of workouts) if (w.startedAt >= from) for (const e of w.entries) {
    const ex = getEx(e.exerciseId), n = mainSets(e).length
    if (!n || ['mobility', 'stretch', 'cardio', 'boxing'].includes(ex.type)) continue
    const v = MUSCLE_TO_V[ex.primary[0]]
    if (ex.pattern === 'push') o.push += n
    if (ex.pattern === 'pull') o.pull += n
    if (v && LOWER.includes(v)) o.lower += n; else if (v && v !== 'core') o.upper += n
  }
  return o
}

// ───── Hồi phục (ước tính) ─────
/** Mỗi buổi cần khoảng 24–96 giờ tùy số hiệp và RPE; mức hồi phục tăng đều theo thời gian. */
export function recovery(workouts: Workout[], overrides: RecoveryOverride[], now = Date.now()) {
  const out = Object.fromEntries(VGROUP_IDS.map(v => [v, { percent: 100, edited: false, last: 0 }])) as Record<VGroup, { percent: number; edited: boolean; last: number }>
  const lastAt: Partial<Record<VGroup, number>> = {}
  for (const o of overrides) if (o.group in out) {
    const g = o.group as VGroup; lastAt[g] = o.at
    out[g] = { percent: Math.min(100, o.percent + ((now - o.at) / (72 * 3.6e6)) * 100), edited: true, last: o.at }
  }
  for (const w of [...workouts].sort(byTime)) {
    const at = w.finishedAt ?? w.startedAt
    if (now - at > 7 * DAY || at > now + DAY) continue
    const load: Partial<Record<VGroup, number>> = {}
    for (const e of w.entries) { const cr = setCredit(getEx(e.exerciseId)); for (const s of mainSets(e)) for (const [v, c] of Object.entries(cr) as [VGroup, number][]) load[v] = (load[v] ?? 0) + c * ((s.rpe ?? (s.type === 'normal' ? 8 : 9.5)) / 8) }
    for (const [v, l] of Object.entries(load) as [VGroup, number][]) {
      if ((lastAt[v] ?? 0) > at) continue
      const need = Math.min(96, 24 + l * 6) * 3.6e6, start = Math.max(0, 100 - l * 12)
      const p = Math.min(100, start + (100 - start) * Math.min(1, Math.max(0, now - at) / need))
      if (p < out[v].percent) out[v] = { ...out[v], percent: p }
      out[v].last = Math.max(out[v].last, at)
    }
  }
  for (const v of VGROUP_IDS) out[v].percent = Math.round(out[v].percent)
  return out
}

// ───── Nhắc sao lưu ─────
/** Từ 5 buổi mới trở lên và chưa xuất JSON trong 14 ngày thì nhắc. Trả về số buổi chưa sao lưu, 0 là không cần. */
export function backupDue(workouts: Workout[], s: Settings, now = Date.now()) {
  if (!s.backupRemind || (s.backupSnoozeUntil ?? 0) > now || (s.lastExportAt ?? 0) > now - 14 * DAY) return 0
  const n = workouts.filter(w => w.status === 'done' && (w.finishedAt ?? w.startedAt) > (s.lastExportAt ?? 0)).length
  return n >= 5 ? n : 0
}

// ───── Giảm tải ─────
export function deloadAdvice(workouts: Workout[], s: Settings, now = Date.now()): { reason: string } | null {
  if ((s.deloadUntil ?? 0) > now || (s.deloadSnoozeUntil ?? 0) > now) return null
  const ws = workouts.filter(w => w.status === 'done' && w.startedAt > (s.lastDeloadAt ?? 0)).sort(byTime)
  const perWeek = new Map<number, number>()
  for (const w of ws) { const k = weekStart(w.startedAt); perWeek.set(k, (perWeek.get(k) ?? 0) + 1) }
  let c = addWeeks(weekStart(now), -1), n = 0
  while ((perWeek.get(c) ?? 0) >= 2) { n++; c = addWeeks(c, -1) }
  const limit = { 1: 6, 2: 5, 3: 4 }[s.level]
  if (n >= limit) return { reason: `Bạn đã tập đều ${n} tuần liền.` }
  const hist = new Map<string, { at: number; v: number }[]>()
  for (const w of ws) if (!w.deload) for (const e of w.entries) {
    const ex = getEx(e.exerciseId), v = Math.max(0, ...mainSets(e).map(x => setBest(ex, x).e1rm ?? 0))
    if (v) hist.set(ex.id, [...(hist.get(ex.id) ?? []), { at: w.startedAt, v }])
  }
  for (const [id, h] of hist) {
    const [a, b, d] = h.slice(-3)
    if (d && now - d.at < 14 * DAY && b.v < a.v * 0.99 && d.v < b.v * 0.99) return { reason: `Thành tích ${getEx(id).name} giảm hai buổi liền.` }
  }
  return null
}

// ───── Tạo buổi tập ─────
export const mkSet = (p: Partial<WSet> = {}): WSet => ({ id: uid(), type: 'normal', kg: null, reps: null, sec: null, meters: null, rpe: null, done: false, ...p })
/** Chỉ tiêu của bài tính bằng: lần, giây hay mét */
export const targetUnit = (ex: Exercise) => (ex.log === 'time' || (ex.log === 'distance' && ex.type === 'cardio') ? 'giây' : ex.log === 'distance' ? 'mét' : 'lần')
export function defaultTarget(ex: Exercise, goal: Goal): { sets: number; repMin: number; repMax: number; restSec: number } {
  const p = ex.prescription[goal], nums = (s: string) => (s.match(/\d+/g) ?? []).map(Number)
  const sets = nums(p.sets)[0] ?? 3
  const src = /\d/.test(p.reps) ? p.reps : p.time
  let [a = 10, b = a] = nums(src); if (b < a) b = a
  if (/phút/.test(src) && src === p.time) { a *= 60; b *= 60 }
  const r = nums(p.rest)[0] ?? 0
  return { sets, repMin: a, repMax: b, restSec: /phút/.test(p.rest) ? r * 60 : r }
}
export function startLoad(ex: Exercise, gym: Gym, unit: Unit) {
  const k = loadKind(ex)
  if (k === 'barbell') return barWeight(ex, gym) || roundLoad(ex, gym, unit, 10)
  return fromUnit(loads(ex, gym, unit, 30)[ex.assisted ? 5 : k === 'stack' ? 1 : 0] ?? 5, unit)
}
export interface Ctx { gym: Gym; settings: Settings; history: Workout[]; deload?: boolean }
export function buildEntry(ex: Exercise, t: { sets: number; repMin: number; repMax: number; restSec: number; supersetId?: string | null; itemId?: string; section?: WEntry['section'] }, c: Ctx): WEntry {
  const section = t.section ?? 'main', prev = section === 'main' ? lastEntry(c.history, ex.id) : null
  const ps = prev?.entry.sets.filter(isWorking) ?? []
  const n = Math.max(1, c.deload && section === 'main' ? Math.ceil(t.sets * 0.6) : t.sets)
  const tu = targetUnit(ex)
  const sets = Array.from({ length: n }, (_, i) => {
    const p = ps[Math.min(i, ps.length - 1)]
    const needKg = ex.log === 'weight_reps' || ex.loadedCarry
    let kg = needKg ? p?.kg ?? startLoad(ex, c.gym, c.settings.unit) : null
    if (kg !== null && p && c.deload) kg = ex.assisted ? kg : roundLoad(ex, c.gym, c.settings.unit, kg * 0.9, 'down')
    return mkSet({ kg, reps: ex.log === 'weight_reps' || ex.log === 'reps' ? p?.reps ?? t.repMin : null, sec: tu === 'giây' ? (ex.type === 'boxing' ? null : p?.sec) ?? t.repMin : null, meters: ex.log === 'distance' ? p?.meters ?? (tu === 'mét' ? t.repMin : null) : null })
  })
  return { id: uid(), exerciseId: ex.id, section, supersetId: t.supersetId ?? null, repMin: t.repMin, repMax: t.repMax, restSec: t.restSec, itemId: t.itemId, sets, note: '' }
}
export function programWeek(p: Program, history: Workout[]) {
  const done = history.filter(w => w.status === 'done' && w.programId === p.id).length
  return Math.floor(done / Math.max(1, p.days.length)) + 1
}
export function nextDay(p: Program, history: Workout[]): ProgramDay | null {
  if (!p.days.length) return null
  const last = history.filter(w => w.status === 'done' && w.programId === p.id).sort((a, b) => b.startedAt - a.startedAt)[0]
  const i = last ? p.days.findIndex(d => d.id === last.dayId) : -1
  return p.days[(i + 1) % p.days.length]
}
export const currentPhase = (p: Program, week: number) => p.phases.find(f => week >= f.from && week <= f.to) ?? null
export const itemSets = (p: Program, it: ProgramItem, week: number) => { const f = currentPhase(p, week); return !f || it.sets === 1 ? it.sets : Math.max(1, it.sets + f.sets - 3) }

const V = (ms: Exercise[]) => { const c = new Map<VGroup, number>(); for (const e of ms) for (const [v, n] of Object.entries(e.type === 'boxing' ? muscleCredit(e) : setCredit(e)) as [VGroup, number][]) c.set(v, (c.get(v) ?? 0) + n); return [...c].sort((a, b) => b[1] - a[1]).map(x => x[0]) }
/** Chọn bài khởi động/giãn cơ phủ nhiều nhóm cơ của buổi tập nhất có thể. */
export function pickPrep(main: Exercise[], group: 'mobility' | 'stretch', gym: Gym, n: number): Exercise[] {
  const want = new Set(V(main)), pool = allExercises().filter(e => e.group === group && !e.custom && available(e, gym)), out: Exercise[] = []
  const hit = (e: Exercise) => [...e.primary.map(m => [MUSCLE_TO_V[m], 2] as const), ...e.secondary.map(m => [MUSCLE_TO_V[m], 1] as const)].reduce((s, [v, w]) => s + (v && want.has(v) ? w : 0), 0) - (e.difficulty - 1)
  while (out.length < n) {
    const c = pool.filter(e => !out.includes(e)).map(e => ({ e, s: hit(e) })).sort((a, b) => b.s - a.s)[0]
    if (!c || c.s <= 0) break
    out.push(c.e); for (const m of c.e.primary) { const v = MUSCLE_TO_V[m]; if (v) want.delete(v) }
  }
  return out
}
export function withPrep(entries: WEntry[], c: Ctx): WEntry[] {
  const main = entries.filter(e => e.section === 'main').map(e => getEx(e.exerciseId))
  const mk = (ex: Exercise, section: 'warmup' | 'cooldown') => buildEntry(ex, { ...defaultTarget(ex, c.settings.goal), sets: 1, restSec: 0, section }, c)
  return [...pickPrep(main, 'mobility', c.gym, 3).map(e => mk(e, 'warmup')), ...entries, ...pickPrep(main, 'stretch', c.gym, 3).map(e => mk(e, 'cooldown'))]
}
export function newWorkout(name: string, entries: WEntry[], c: Ctx, p?: Program, day?: ProgramDay): Workout {
  return { id: uid(), name, startedAt: Date.now(), finishedAt: null, status: 'active', programId: p?.id ?? null, dayId: day?.id ?? null, gymId: c.gym.id, deload: !!c.deload, entries: c.settings.autoWarmup && entries.length ? withPrep(entries, c) : entries, restEndsAt: null, restTotal: 0, note: '' }
}
/** Buổi tập sau khi khớp với dụng cụ của phòng gym: bài thiếu dụng cụ được thay bằng bài tương tự, `ex` là null khi không có bài nào thay được. */
export function fitDay(day: ProgramDay, gym: Gym, goal: Goal, level?: Difficulty): { it: ProgramItem; ex: Exercise | null; from?: Exercise }[] {
  const used = day.items.map(i => i.exerciseId)
  return day.items.map(it => {
    const own = getEx(it.exerciseId); if (available(own, gym)) return { it, ex: own }
    const ex = substitutes(own, gym, used, 1, { level })[0]; if (!ex) return { it, ex: null, from: own }
    used.push(ex.id)
    return { it: targetUnit(own) === targetUnit(ex) ? it : { ...it, ...defaultTarget(ex, goal), sets: it.sets }, ex, from: own }
  })
}
/** Bao nhiêu bài trong giáo án tập được ngay với dụng cụ hiện có */
export function programFit(p: Program, gym: Gym) { const all = p.days.flatMap(d => d.items); return { ok: all.filter(i => available(getEx(i.exerciseId), gym)).length, total: all.length } }
/** Số hiệp, số lần và giờ nghỉ của giáo án có sẵn theo mục tiêu. Tăng cơ dùng số gốc; người mới không bị chuyển sang tạ nặng ít lần. */
function goalTarget(p: Program, it: ProgramItem, goal: Goal, level: Difficulty): ProgramItem {
  // Hiệp boxing tính theo đồng hồ, không đổi theo mục tiêu tập tạ
  if (goal === 'muscle' || p.id === 'beginner-8w' || getEx(it.exerciseId).type === 'boxing' || (goal === 'strength' && level === 1)) return it
  return { ...it, ...defaultTarget(getEx(it.exerciseId), goal) }
}
/** Chỉnh giáo án có sẵn theo mục tiêu. Bài người dùng đã tự sửa thì giữ nguyên; bản cũ chưa đổi số hiệp cũng được nhận ra. */
export function retarget(p: Program, orig: Program, goal: Goal, level: Difficulty): Program {
  const src = new Map(orig.days.flatMap(d => d.items).map(i => [i.id, i])), same = (a: ProgramItem, b: ProgramItem, sets: number) => (a.sets === b.sets || a.sets === sets) && a.repMin === b.repMin && a.repMax === b.repMax && a.restSec === b.restSec
  return { ...p, days: p.days.map(d => ({ ...d, items: d.items.map(i => {
    const o = src.get(i.id); if (!o || o.exerciseId !== i.exerciseId || !(['muscle', 'strength', 'fatloss', 'health'] as Goal[]).some(g => same(i, goalTarget(orig, o, g, 2), o.sets))) return i
    const { sets, repMin, repMax, restSec } = goalTarget(orig, o, goal, level); return { ...i, sets, repMin, repMax, restSec }
  }) })) }
}
export function workoutFromDay(p: Program, day: ProgramDay, ctx: Ctx): Workout {
  const c = { ...ctx, deload: (ctx.settings.deloadUntil ?? 0) > Date.now() }
  const week = programWeek(p, c.history), entries: WEntry[] = []
  for (const { it, ex, from } of fitDay(day, c.gym, c.settings.goal, c.settings.level)) {
    if (!ex) continue
    const e = buildEntry(ex, { sets: itemSets(p, it, week), repMin: it.repMin, repMax: it.repMax, restSec: it.restSec, supersetId: it.supersetId, itemId: it.id }, c)
    entries.push(from ? { ...e, replacedFrom: from.id } : e)
  }
  return newWorkout(day.name, entries, c, p, day)
}

// ───── Buổi tập nhanh ─────
export type Focus = 'auto' | 'full' | 'upper' | 'lower'
const SLOTS: Record<Exclude<Focus, 'auto'>, VGroup[]> = { full: ['quads', 'chest', 'back', 'hamstrings', 'shoulders', 'core', 'glutes', 'biceps', 'triceps'], upper: ['chest', 'back', 'shoulders', 'back', 'triceps', 'biceps', 'chest', 'shoulders', 'core'], lower: ['quads', 'hamstrings', 'glutes', 'quads', 'calves', 'core', 'hips', 'glutes'] }
export function entrySeconds(ex: Exercise, sets: number, repMax: number, rest: number) {
  const work = targetUnit(ex) === 'giây' ? repMax : targetUnit(ex) === 'mét' ? repMax * 1.2 : repMax * 3.5
  return sets * work * (ex.unilateral ? 2 : 1) + Math.max(0, sets - 1) * rest + 60
}
export const workoutSeconds = (es: WEntry[]) => es.reduce((t, e) => t + (e.section === 'main' ? entrySeconds(getEx(e.exerciseId), e.sets.length, e.repMax, e.restSec) : 50), 0)
export function quickWorkout(minutes: number, focus: Focus, c: Ctx, overrides: RecoveryOverride[] = []): Workout {
  const rec = recovery(c.history, overrides)
  const avg = (vs: VGroup[]) => vs.reduce((a, v) => a + rec[v].percent, 0) / vs.length
  let f = focus
  if (f === 'auto') { const u = avg(['chest', 'back', 'shoulders']), l = avg(['quads', 'hamstrings', 'glutes']); f = Math.abs(u - l) < 15 ? 'full' : u > l ? 'upper' : 'lower' }
  let slots = SLOTS[f]
  if (focus === 'auto') slots = [...slots].sort((a, b) => Number(rec[b].percent >= 50) - Number(rec[a].percent >= 50))
  const budget = minutes * 60 - (c.settings.autoWarmup ? 300 : 0), entries: WEntry[] = [], used: string[] = []
  let t = 0
  const deload = (c.settings.deloadUntil ?? 0) > Date.now()
  for (const v of slots) {
    const pool = allExercises().filter(e => !e.custom && !used.includes(e.id) && available(e, c.gym) && e.difficulty <= c.settings.level && !e.needsCoach && !['mobility', 'stretch', 'cardio', 'boxing'].includes(e.type) && MUSCLE_TO_V[e.primary[0]] === v)
    const fam = (e: Exercise) => (lastEntry(c.history, e.id) ? 15 : 0)
    const best = pool.map(e => ({ e, s: (e.type === 'compound' ? 20 : 0) + (e.log === 'weight_reps' ? 12 : 0) + (COMMON.has(e.id) ? 8 : 0) + fam(e) - (e.unilateral ? 10 : 0) - (e.equipment.length - 1) * 2 })).sort((a, b) => b.s - a.s)[0]?.e
    if (!best) continue
    const d = defaultTarget(best, c.settings.goal), rest = minutes <= 30 ? Math.min(60, d.restSec) : Math.min(120, d.restSec), sets = minutes <= 20 ? 2 : Math.min(3, Math.max(2, d.sets))
    const sec = entrySeconds(best, sets, d.repMax, rest)
    if (entries.length && t + sec > budget) continue
    used.push(best.id); t += sec
    entries.push(buildEntry(best, { ...d, sets, restSec: rest }, { ...c, deload }))
  }
  return newWorkout(`Tập nhanh ${minutes} phút`, entries, { ...c, deload })
}

export function recommendProgram(s: Pick<Settings, 'level' | 'daysPerWeek'>, gym: Gym): { id: string; reason: string } {
  const weights = ['barbell', 'dumbbell', 'smith', 'cable', 'leg_press', 'chest_press'].some(e => gym.equipment.includes(e))
  if (!weights && gym.equipment.includes('heavy_bag')) return { id: 'boxing-beginner-8w', reason: 'Bạn có bao cát và chưa có tạ: giáo án này dạy boxing từ thế đứng đến combo.' }
  if (!weights) return { id: 'home-3', reason: 'Hồ sơ hiện tại chưa có tạ hoặc máy, nên bắt đầu với bài dùng trọng lượng cơ thể.' }
  if (!gym.equipment.some(e => ['barbell', 'smith', 'cable', 'leg_press', 'chest_press'].includes(e))) return { id: 'dumbbell-3', reason: 'Bạn có tạ đơn nhưng không có tạ đòn hay máy: giáo án này chỉ dùng tạ đơn, ghế và sàn.' }
  const machines = ['leg_press', 'chest_press', 'lat_pulldown', 'seated_row'].filter(e => gym.equipment.includes(e)).length >= 3
  if (s.level === 1) return machines ? { id: 'beginner-8w', reason: 'Bạn mới tập: bắt đầu trên máy, số hiệp tăng dần trong 8 tuần.' } : { id: 'full-body-3', reason: 'Bạn mới tập: toàn thân 3 buổi giúp lặp lại mỗi động tác nhiều lần để quen kỹ thuật.' }
  if (s.daysPerWeek >= 6) return { id: 'ppl-6', reason: 'Bạn có thể tập 6 buổi: Push/Pull/Legs chia đều khối lượng, mỗi nhóm cơ 2 lần mỗi tuần.' }
  if (s.daysPerWeek >= 4) return { id: 'upper-lower-4', reason: `Với ${s.daysPerWeek} buổi mỗi tuần, chia thân trên và thân dưới là lựa chọn cân đối.` }
  return { id: 'full-body-3', reason: `Với ${s.daysPerWeek} buổi mỗi tuần, tập toàn thân giúp mỗi nhóm cơ được lặp lại đủ.` }
}
