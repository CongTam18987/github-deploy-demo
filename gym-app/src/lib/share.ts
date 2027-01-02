import type { Exercise, Muscle, Program, Workout } from '../types'
import { BACK, BODY, FRONT } from '../components/BodyMap'
import { blankExercise } from './backup'
import { BUILTIN, EQ, getEx, hasEx, isBuiltin } from './data'
import { boxingStats } from './boxing'
import { clock, date, PRL, prText, vn } from './format'
import { GROUPS, LOGS, MUSCLES, PATTERNS, TYPES } from './labels'
import { mainSets, toUnit, uid, workoutSets, workoutVolume, type PR, type Unit } from './logic'

// ───── Ảnh tóm tắt buổi tập, vẽ ngay trên máy. Không đưa tên, cân nặng hay số đo cơ thể vào ảnh. ─────
export const SHARE_W = 1080, SHARE_H = 1350
export function volumeText(w: Workout, unit: Unit): [string, string] {
  const v = toUnit(workoutVolume(w), unit)
  return unit === 'kg' && v >= 1000 ? [vn(v / 1000, 2), 'tấn'] : [vn(v, 0), unit]
}
export function workedMuscles(w: Workout) {
  const main = new Set<Muscle>(), aux = new Set<Muscle>()
  for (const e of w.entries) if (mainSets(e).length) { const ex = getEx(e.exerciseId); ex.primary.forEach(m => main.add(m)); ex.secondary.forEach(m => aux.add(m)) }
  main.forEach(m => aux.delete(m)); return { main, aux }
}
function wrap(c: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const out: string[] = []; let line = ''
  for (const w of text.split(/\s+/)) { const t = line ? `${line} ${w}` : w; if (line && c.measureText(t).width > width) { out.push(line); line = w } else line = t }
  if (line) out.push(line)
  const cut = out.slice(0, max), fit = (s: string, more: boolean) => { let t = s; while (t && c.measureText(t + (more || t !== s ? '…' : '')).width > width) t = t.slice(0, -1); return t + (more || t !== s ? '…' : '') }
  return cut.map((l, i) => fit(l, i === max - 1 && out.length > max))
}
export async function workoutImage(w: Workout, prs: PR[], unit: Unit): Promise<Blob> {
  const cv = document.createElement('canvas'); cv.width = SHARE_W; cv.height = SHARE_H
  const c = cv.getContext('2d')!, sans = '"Be Vietnam Pro", sans-serif', num = '"Barlow Condensed", "Be Vietnam Pro", sans-serif'
  const { main, aux } = workedMuscles(w), groups = [...main].map(m => MUSCLES[m]).join(', '), sample = `${w.name} ${groups} ÂĂĐÊÔƠƯẠẾỜỰấđ 0123`
  await Promise.all([`400 30px ${sans}`, `600 30px ${sans}`, `700 30px ${sans}`, `600 30px ${num}`].map(f => document.fonts.load(f, sample).catch(() => [])))
  const text = (s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y) }
  const box = (x: number, y: number, a: number, b: number, r: number, color: string) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, a, b, r); c.fill() }
  box(0, 0, SHARE_W, SHARE_H, 0, '#101318')
  // logo: thanh đòn và bánh tạ, giống biểu tượng app
  const k = 88 / 512, L = (x: number, y: number, a: number, b: number, r: number, color: string) => box(72 + x * k, 64 + y * k, a * k, b * k, r * k, color)
  L(0, 0, 512, 512, 96, '#272e39'); L(56, 240, 400, 32, 8, '#AAB3BF'); L(120, 120, 52, 272, 14, '#FFC61A'); L(340, 120, 52, 272, 14, '#FFC61A'); L(82, 172, 30, 168, 10, '#F1F3F5'); L(400, 172, 30, 168, 10, '#F1F3F5')
  text('Sổ Tập', 184, 124, `700 44px ${sans}`, '#f1f3f5'); text(date(w.startedAt, { day: 'numeric', month: 'numeric', year: 'numeric' }), 1008, 124, `600 42px ${num}`, '#aab3bf', 'right')
  c.font = `700 72px ${sans}`; const title = wrap(c, w.name, 936, 2); title.forEach((l, i) => text(l, 72, 264 + i * 84, `700 72px ${sans}`, '#f1f3f5'))
  let y = 264 + title.length * 84 - 24
  const [v, u] = volumeText(w, unit), bx = boxingStats([w]), stats: [string, string][] = [...(bx.rounds && !workoutSets(w) ? [[String(bx.rounds), 'hiệp boxing'], [vn(bx.sec / 60), 'phút boxing']] as [string, string][] : [[v, `${u} đã nâng`], [String(workoutSets(w)), 'hiệp chính']] as [string, string][]), [clock((w.finishedAt ?? w.startedAt) - w.startedAt), 'thời gian']]
  stats.forEach(([a, b], i) => { const x = 72 + i * 316; box(x, y, 304, 170, 24, '#1a1f27'); text(a, x + 28, y + 92, `600 84px ${num}`, '#ffc61a'); text(b, x + 28, y + 138, `400 28px ${sans}`, '#aab3bf') })
  y += 214
  // bản đồ cơ: mặt trước và mặt sau
  const bh = SHARE_H - 110 - y, sc = Math.min(bh / 388, 1.62), bw = 136 * sc
  ;[FRONT, BACK].forEach((R, i) => {
    c.save(); c.translate(72 + i * (bw + 10) - 32 * sc, y - 4 * sc); c.scale(sc, sc)
    const both = (d: string, paint: (p: Path2D) => void) => { const p = new Path2D(d); paint(p); c.save(); c.transform(-1, 0, 0, 1, 200, 0); paint(p); c.restore() }
    c.fillStyle = '#454f5d'; c.beginPath(); c.ellipse(100, 27, 14, 18, 0, 0, 7); c.fill(); both(BODY, p => c.fill(p)); c.strokeStyle = '#101318'; c.lineWidth = 1.4; c.lineJoin = 'round'
    for (const [m, d] of Object.entries(R) as [Muscle, string][]) { c.fillStyle = main.has(m) || main.has('full_body') ? '#ff6b5e' : aux.has(m) ? '#98483f' : '#454f5d'; both(d, p => { c.fill(p); c.stroke(p) }) }
    c.restore()
  })
  const x = 72 + 2 * bw + 50, width = 1008 - x; let yy = y + 36
  if (prs.length) {
    const seen = [...new Map(prs.map(p => [p.exerciseId, p])).values()]
    text(`${seen.length} bài có kỷ lục mới`, x, yy, `700 34px ${sans}`, '#ffc61a'); yy += 50
    for (const p of seen.slice(0, 3)) { c.font = `600 28px ${sans}`; for (const l of wrap(c, getEx(p.exerciseId).name, width, 2)) { text(l, x, yy, `600 28px ${sans}`, '#f1f3f5'); yy += 36 } text(`${PRL[p.key]}: ${prText(p.key, p.value, unit)}`, x, yy + 2, `400 26px ${sans}`, '#aab3bf'); yy += 56 }
    yy += 12
  }
  text('Cơ đã tập', x, yy, `700 34px ${sans}`, '#f1f3f5'); yy += 46; c.font = `400 28px ${sans}`
  for (const l of wrap(c, groups || 'Không có hiệp chính', width, Math.max(2, Math.min(7, Math.floor((SHARE_H - 120 - yy) / 38))))) { text(l, x, yy, `400 28px ${sans}`, '#d5dbe2'); yy += 38 }
  text('Ghi bằng Sổ Tập, sổ tập gym tiếng Việt', 72, SHARE_H - 48, `400 26px ${sans}`, '#aab3bf')
  return new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('Trình duyệt không tạo được ảnh.'))), 'image/png'))
}

// ───── Link chia sẻ giáo án: toàn bộ giáo án nằm trong phần sau dấu # nên không gửi lên máy chủ nào ─────
type Item = [string, number, number, number, number, number]
interface Packed { n: string; d: string; l: string; w: number | null; f: [number, number, string, number, string][]; c?: string; b: [string, Item[]][]; x: Partial<Exercise>[] }
const b64 = (u: Uint8Array) => { let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const MAX = 400_000
async function pipe(u: Uint8Array, t: CompressionStream | DecompressionStream) {
  const r = new Blob([u as BlobPart]).stream().pipeThrough(t as ReadableWritablePair<Uint8Array, Uint8Array>).getReader(), out: Uint8Array[] = []; let n = 0
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MAX) { void r.cancel(); throw new Error('quá lớn') } out.push(value) }
  const all = new Uint8Array(n); let i = 0; for (const p of out) { all.set(p, i); i += p.length } return all
}
export async function encodeProgram(p: Program): Promise<string> {
  const ids = [...new Set(p.days.flatMap(d => d.items.map(i => i.exerciseId)))].filter(hasEx)
  const o: Packed = { n: p.name, d: p.desc, l: p.level, w: p.weeks, f: p.phases.map(f => [f.from, f.to, f.title, f.sets, f.note]), c: p.cover,
    b: p.days.map(d => { const ss: string[] = []; return [d.name, d.items.filter(i => hasEx(i.exerciseId)).map(i => { let k = 0; if (i.supersetId) { if (!ss.includes(i.supersetId)) ss.push(i.supersetId); k = ss.indexOf(i.supersetId) + 1 } return [i.exerciseId, i.sets, i.repMin, i.repMax, i.restSec, k] })] }),
    x: ids.filter(i => !isBuiltin(i)).map(i => { const { id, name, nameEn, group, primary, secondary, equipment, difficulty, type, pattern, log, unilateral, steps, safety, prescription, volumeFactor } = getEx(i); return { id, name, nameEn, group, primary, secondary, equipment, difficulty, type, pattern, log, unilateral, steps, safety, prescription, volumeFactor } }) }
  const raw = new TextEncoder().encode(JSON.stringify(o))
  return 'CompressionStream' in window ? 'z' + b64(await pipe(raw, new CompressionStream('deflate-raw'))) : 'r' + b64(raw)
}
/** Nội dung link do người khác tạo nên kiểm tra từng trường, chỉ giữ giá trị hợp lệ. */
export async function decodeProgram(code: string): Promise<{ program: Program; custom: Exercise[] }> {
  const bad = new Error('Link giáo án bị thiếu hoặc hỏng. Hãy nhờ người gửi sao chép lại cả link.')
  let o: Packed
  try { const u = un64(code.slice(1)); if (!'zr'.includes(code[0]) || u.length > MAX) throw bad; o = JSON.parse(new TextDecoder().decode(code[0] === 'z' ? await pipe(u, new DecompressionStream('deflate-raw')) : u)) } catch { throw bad }
  if (!o || typeof o.n !== 'string' || !Array.isArray(o.b) || !o.b.length || o.b.length > 14) throw bad
  const str = (s: unknown, n: number) => (typeof s === 'string' ? s.slice(0, n) : ''), int = (v: unknown, a: number, b: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : d)
  const pick = <T extends string>(v: unknown, m: Record<T, unknown>, d: T): T => (typeof v === 'string' && Object.hasOwn(m, v) ? (v as T) : d), list = (v: unknown, ok: (s: string) => boolean) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && ok(x)) : [])
  const map = new Map<string, string>(), custom: Exercise[] = []
  for (const x of Array.isArray(o.x) ? o.x.slice(0, 60) : []) {
    const old = str(x?.id, 80), name = str(x?.name, 80).trim(), primary = list(x?.primary, m => Object.hasOwn(MUSCLES, m)) as Muscle[]; if (!old || !name || !primary.length) continue
    const same = hasEx(old) && getEx(old).name === name; if (same) { map.set(old, old); continue }
    const e = blankExercise({ name, nameEn: str(x.nameEn, 80) || name, group: pick(x.group, GROUPS, 'core'), primary, secondary: list(x.secondary, m => Object.hasOwn(MUSCLES, m)) as Muscle[], equipment: list(x.equipment, q => EQ.has(q)), type: pick(x.type, TYPES, 'compound'), pattern: pick(x.pattern, PATTERNS, 'push'), log: pick(x.log, LOGS, 'reps'), difficulty: int(x.difficulty, 1, 3, 1) as Exercise['difficulty'], unilateral: !!x.unilateral, steps: list(x.steps, () => true).slice(0, 20).map(s => s.slice(0, 400)), safety: str(x.safety, 600), volumeFactor: int(x.volumeFactor, 1, 4, 1) })
    if (!e.equipment.length) e.equipment = ['none']
    for (const g of Object.keys(e.prescription) as (keyof Exercise['prescription'])[]) { const q = x.prescription?.[g]; if (q) e.prescription[g] = { sets: str(q.sets, 40) || '3', reps: str(q.reps, 40), time: str(q.time, 40), rest: str(q.rest, 40) } }
    map.set(old, e.id); custom.push(e)
  }
  const days = o.b.map((d, di) => {
    if (!Array.isArray(d) || !Array.isArray(d[1])) throw bad
    const ss = new Map<number, string>(), sid = (k: unknown) => { const n = int(k, 0, 50, 0); if (!n) return null; if (!ss.has(n)) ss.set(n, uid()); return ss.get(n)! }
    return { id: uid(), name: str(d[0], 40).trim() || `Buổi ${di + 1}`, items: d[1].slice(0, 40).flatMap(i => { if (!Array.isArray(i)) return []; const id = map.get(String(i[0])) ?? (BUILTIN.some(e => e.id === i[0]) ? String(i[0]) : null); if (!id) return []; const a = int(i[2], 1, 7200, 8); return [{ id: uid(), exerciseId: id, sets: int(i[1], 1, 20, 3), repMin: a, repMax: Math.max(a, int(i[3], 1, 7200, 12)), restSec: int(i[4], 0, 900, 90), supersetId: sid(i[5]) }] }) }
  })
  if (!days.some(d => d.items.length)) throw bad
  const phases = (Array.isArray(o.f) ? o.f.slice(0, 20) : []).flatMap(f => (Array.isArray(f) ? [{ from: int(f[0], 1, 104, 1), to: int(f[1], 1, 104, 1), title: str(f[2], 60), sets: int(f[3], 1, 10, 3), note: str(f[4], 300) }] : []))
  return { custom, program: { id: 'p-' + uid(), name: str(o.n, 60).trim() || 'Giáo án được chia sẻ', desc: str(o.d, 600), level: str(o.l, 60), weeks: o.w == null ? null : int(o.w, 1, 104, 8), phases, days, builtin: false, cover: ['fullbody', 'upperlower', 'ppl', 'home', 'beginner'].includes(o.c ?? '') ? o.c : undefined, createdAt: Date.now() } }
}
export const programLink = async (p: Program) => `${location.href.split('#')[0]}#/giao-an/nhap?d=${await encodeProgram(p)}`
/** Lấy phần mã từ link người dùng dán vào, hoặc từ chính đoạn mã */
export const linkCode = (s: string) => s.match(/[?&]d=([\w-]+)/)?.[1] ?? (/^[zr][\w-]{20,}$/.test(s.trim()) ? s.trim() : '')
