import { db, TABLES, DEFAULT_SETTINGS, patchSettings, seed } from './db'
import { getEx, BUILTIN } from './data'
import { dayKey, uid, LB, mkSet } from './logic'
import { norm } from './data'
import type { Exercise, Group, Muscle, SetType, WEntry, Workout } from '../types'
import { SET_TYPES } from './labels'

// ───── JSON ─────
export interface Backup { app: 'so-tap'; version: 1; exportedAt: string; data: Record<(typeof TABLES)[number], unknown[]> }
export async function exportJSON(): Promise<Backup> {
  const data = {} as Backup['data']
  await db.transaction('r', db.tables, async () => { for (const t of TABLES) data[t] = await db.table(t).toArray() })
  return { app: 'so-tap', version: 1, exportedAt: new Date().toISOString(), data }
}
export function parseBackup(text: string): Backup {
  let b: Backup
  try { b = JSON.parse(text) } catch { throw new Error('Tệp không phải JSON hợp lệ. Hãy chọn tệp do app này xuất ra.') }
  if (b?.app !== 'so-tap' || !b.data) throw new Error('Tệp này không phải bản sao lưu của Sổ Tập.')
  if (b.version !== 1) throw new Error('Bản sao lưu được tạo từ phiên bản mới hơn. Hãy cập nhật app rồi thử lại.')
  const key: Record<string, string> = { settings: 'id', favorites: 'exerciseId', notes: 'exerciseId', recovery: 'group' }
  for (const t of TABLES) {
    if (!Array.isArray(b.data[t])) throw new Error(`Bản sao lưu thiếu phần "${t}".`)
    if (!b.data[t].every(r => r && typeof (r as Record<string, unknown>)[key[t] ?? 'id'] === 'string')) throw new Error(`Phần "${t}" có dòng bị hỏng.`)
  }
  for (const w of b.data.workouts as Workout[]) if (typeof w.startedAt !== 'number' || !Array.isArray(w.entries) || !w.entries.every(e => typeof e.exerciseId === 'string' && Array.isArray(e.sets))) throw new Error('Có buổi tập bị hỏng trong bản sao lưu.')
  return b
}
/** Thay toàn bộ dữ liệu trong một giao dịch: lỗi giữa chừng thì giữ nguyên dữ liệu cũ. */
export async function restoreJSON(b: Backup) {
  await db.transaction('rw', db.tables, async () => { for (const t of TABLES) { await db.table(t).clear(); await db.table(t).bulkPut(b.data[t]) }
    const s = await db.settings.get('app'); await db.settings.put({ ...DEFAULT_SETTINGS, ...s, id: 'app' }) })
  await seed()
}

// ───── CSV ─────
const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
/** Tránh ô bắt đầu bằng = + - @ bị Excel hiểu là công thức */
const txt = (s: string) => (/^[=+\-@\t]/.test(s) ? `'${s}` : s)
export function toCSV(workouts: Workout[]) {
  const head = ['ngay', 'gio_bat_dau', 'thoi_luong_phut', 'buoi_tap', 'bai_tap', 'ten_tieng_anh', 'phan', 'hiep', 'loai_hiep', 'kg', 'so_lan', 'giay', 'met', 'rpe', 'ghi_chu']
  const rows = [head]
  const p2 = (n: number) => String(n).padStart(2, '0')
  for (const w of [...workouts].filter(w => w.status === 'done').sort((a, b) => a.startedAt - b.startedAt)) for (const e of w.entries) {
    const ex = getEx(e.exerciseId), d = new Date(w.startedAt)
    e.sets.filter(s => s.done).forEach((s, i) => rows.push([`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, `${p2(d.getHours())}:${p2(d.getMinutes())}`, w.finishedAt ? Math.round((w.finishedAt - w.startedAt) / 60000) : '', txt(w.name), txt(ex.name), txt(ex.nameEn), { warmup: 'khởi động', main: 'chính', cooldown: 'giãn cơ' }[e.section], i + 1, SET_TYPES[s.type].label, s.kg == null ? '' : Math.round(s.kg * 100) / 100, s.reps ?? '', s.sec ?? '', s.meters ?? '', s.rpe ?? '', txt(e.note)].map(String)))
  }
  return '\ufeff' + rows.map(r => r.map(esc).join(',')).join('\r\n') + '\r\n'
}
export function parseCSV(text: string): string[][] {
  const t = text.replace(/^\ufeff/, ''), first = t.slice(0, t.search(/\r?\n|$/))
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []; let row: string[] = [], cur = '', inQ = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (inQ) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++ } else inQ = false } else cur += c }
    else if (c === '"') inQ = true
    else if (c === sep) { row.push(cur); cur = '' }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = '' }
    else if (c !== '\r') cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim()))
}
interface RawSet { name: string; type: SetType; kg: number | null; reps: number | null; sec: number | null; meters: number | null; rpe: number | null; note: string; superset: string }
export interface ParsedImport { source: 'Strong' | 'Hevy'; needsUnit: boolean; workouts: { name: string; startedAt: number; finishedAt: number; note: string; sets: RawSet[] }[]; names: string[]; skippedRows: number }
const num = (s?: string) => { if (!s?.trim()) return null; const n = Number(s.trim().replace(/^(\d+),(\d+)$/, '$1.$2')); return Number.isFinite(n) ? n : null }
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
export function parseDate(s: string): number {
  let m = s.match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d?):(\d\d)(?::(\d\d))?/)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)).getTime()
  m = s.match(/^(\d{1,2}) (\w{3})\w*,? (\d{4}),? (\d\d?):(\d\d)/)
  if (m && MON.includes(m[2].toLowerCase())) return new Date(+m[3], MON.indexOf(m[2].toLowerCase()), +m[1], +m[4], +m[5]).getTime()
  m = s.match(/^(\w{3})\w* (\d{1,2}),? (\d{4}),? (\d\d?):(\d\d)\s*(AM|PM)?/i)
  if (m && MON.includes(m[1].toLowerCase())) { let h = +m[4]; if (m[6]) h = (h % 12) + (/pm/i.test(m[6]) ? 12 : 0); return new Date(+m[3], MON.indexOf(m[1].toLowerCase()), +m[2], h, +m[5]).getTime() }
  return Date.parse(s)
}
const dur = (s?: string) => { if (!s) return 0; const h = s.match(/(\d+)\s*h/), m = s.match(/(\d+)\s*m/), x = s.match(/(\d+)\s*s/); return h || m || x ? (+(h?.[1] ?? 0) * 3600 + +(m?.[1] ?? 0) * 60 + +(x?.[1] ?? 0)) * 1000 : (num(s) ?? 0) * 1000 }
export function parseImport(text: string, unit: 'kg' | 'lb' = 'kg'): ParsedImport {
  const [head, ...rows] = parseCSV(text)
  if (!head) throw new Error('Tệp CSV trống.')
  const h = head.map(x => x.trim().toLowerCase()), col = (...n: string[]) => h.findIndex(x => n.includes(x))
  const hevy = col('exercise_title') >= 0, strong = col('exercise name') >= 0 && col('set order') >= 0
  if (!hevy && !strong) throw new Error('Không nhận ra định dạng. Hãy chọn tệp CSV xuất từ Strong hoặc Hevy.')
  const map = new Map<string, ParsedImport['workouts'][number]>(); const names = new Set<string>(); let skipped = 0, needsUnit = false
  const g = (r: string[], i: number) => (i >= 0 ? r[i] ?? '' : '')
  for (const r of rows) {
    let start: number, end = 0, title: string, wnote: string, s: RawSet
    if (hevy) {
      start = parseDate(g(r, col('start_time'))); end = parseDate(g(r, col('end_time'))); title = g(r, col('title')); wnote = g(r, col('description'))
      const lb = num(g(r, col('weight_lbs'))), mi = num(g(r, col('distance_miles'))), km = num(g(r, col('distance_km'))), ty = g(r, col('set_type')).toLowerCase()
      s = { name: g(r, col('exercise_title')).trim(), type: ty === 'warmup' ? 'warmup' : ty.startsWith('drop') ? 'drop' : ty === 'failure' ? 'failure' : 'normal', kg: lb != null ? lb / LB : num(g(r, col('weight_kg'))), reps: num(g(r, col('reps'))), sec: num(g(r, col('duration_seconds'))), meters: mi != null ? mi * 1609.34 : km != null ? km * 1000 : null, rpe: num(g(r, col('rpe'))), note: g(r, col('exercise_notes')), superset: g(r, col('superset_id')) }
    } else {
      const ord = g(r, col('set order')).trim().toUpperCase()
      if (ord === 'REST TIMER' || ord === 'NOTE') continue
      start = parseDate(g(r, col('date'))); title = g(r, col('workout name')); wnote = g(r, col('workout notes')); end = start + dur(g(r, col('duration', 'workout duration')) || g(r, col('duration (sec)')))
      const wu = g(r, col('weight unit')).toLowerCase(), du = g(r, col('distance unit')).toLowerCase(), wkg = col('weight (kg)'), wlb = col('weight (lbs)', 'weight (lb)')
      const u = wkg >= 0 ? 'kg' : wlb >= 0 || wu.startsWith('lb') ? 'lb' : wu.startsWith('kg') ? 'kg' : ((needsUnit = true), unit)
      const w = num(g(r, wkg >= 0 ? wkg : wlb >= 0 ? wlb : col('weight'))), dm = col('distance (meters)'), d = num(g(r, dm >= 0 ? dm : col('distance')))
      const sec = num(g(r, col('seconds')))
      s = { name: g(r, col('exercise name')).trim(), type: ord.startsWith('W') ? 'warmup' : ord.startsWith('D') ? 'drop' : ord.startsWith('F') ? 'failure' : 'normal', kg: w == null ? null : u === 'lb' ? w / LB : w, reps: num(g(r, col('reps'))) || null, sec: sec || null, meters: d ? (dm >= 0 || du === 'm' ? d : du.startsWith('mi') ? d * 1609.34 : du ? d * 1000 : u === 'lb' ? d * 1609.34 : d * 1000) : null, rpe: num(g(r, col('rpe'))) || null, note: g(r, col('notes')), superset: '' }
    }
    if (!s.name || !Number.isFinite(start) || (s.reps == null && s.sec == null && s.meters == null)) { skipped++; continue }
    names.add(s.name)
    const k = `${start}|${title}`
    if (!map.has(k)) map.set(k, { name: title || 'Buổi tập', startedAt: start, finishedAt: Number.isFinite(end) && end > start ? end : start, note: wnote, sets: [] })
    map.get(k)!.sets.push(s)
  }
  if (!map.size) throw new Error('Tệp không có hiệp tập nào đọc được.')
  return { source: hevy ? 'Hevy' : 'Strong', needsUnit, workouts: [...map.values()], names: [...names].sort(), skippedRows: skipped }
}
/** Tên trong Strong/Hevy khác tên trong thư viện */
const ALIAS: Record<string, string> = { plank: 'plank', 'push up': 'push-up', 'russian twist': 'russian-twist', 'lunge bodyweight': 'reverse-lunge', 'jumping jack': 'jumping-jack', 'bench press barbell': 'bench-press', 'bench press dumbbell': 'dumbbell-bench-press', 'incline bench press barbell': 'incline-bench-press', 'incline bench press dumbbell': 'incline-dumbbell-press', 'decline bench press barbell': 'decline-bench-press', 'bench press smith machine': 'smith-bench-press', 'chest press machine': 'machine-chest-press', 'pec deck machine': 'pec-deck-fly', 'butterfly pec deck': 'pec-deck-fly', 'chest fly': 'pec-deck-fly', 'chest fly machine': 'pec-deck-fly', 'chest fly dumbbell': 'dumbbell-fly', 'cable fly crossovers': 'cable-fly-mid', 'cable crossover': 'cable-crossover', 'squat barbell': 'back-squat', 'front squat barbell': 'front-squat', 'squat smith machine': 'smith-squat', 'squat bodyweight': 'bodyweight-squat', 'box squat barbell': 'box-squat', 'deadlift barbell': 'deadlift', 'deadlift trap bar': 'trap-bar-deadlift', 'sumo deadlift barbell': 'sumo-deadlift', 'sumo deadlift': 'sumo-deadlift', 'romanian deadlift barbell': 'romanian-deadlift', 'romanian deadlift dumbbell': 'dumbbell-romanian-deadlift', 'overhead press barbell': 'overhead-press', 'shoulder press barbell': 'overhead-press', 'strict military press barbell': 'overhead-press', 'overhead press dumbbell': 'standing-dumbbell-press', 'shoulder press dumbbell': 'dumbbell-shoulder-press', 'seated overhead press dumbbell': 'dumbbell-shoulder-press', 'seated overhead press barbell': 'seated-barbell-press', 'shoulder press machine plates': 'machine-shoulder-press', 'shoulder press machine': 'machine-shoulder-press', 'seated shoulder press machine': 'machine-shoulder-press', 'arnold press dumbbell': 'arnold-press', 'lateral raise dumbbell': 'lateral-raise', 'lateral raise cable': 'cable-lateral-raise', 'front raise dumbbell': 'front-raise', 'reverse fly dumbbell': 'rear-delt-fly', 'rear delt reverse fly dumbbell': 'rear-delt-fly', 'rear delt reverse fly machine': 'reverse-pec-deck', 'reverse fly machine': 'reverse-pec-deck', 'bent over row barbell': 'barbell-row', 'bent over row dumbbell': 'dumbbell-bent-over-row', 'bent over one arm row dumbbell': 'dumbbell-row', 'dumbbell row': 'dumbbell-row', 'pendlay row barbell': 'pendlay-row', 't bar row': 't-bar-row', 'seated row cable': 'seated-cable-row', 'seated cable row v grip cable': 'seated-cable-row', 'seated cable row bar wide grip': 'wide-grip-seated-row', 'lat pulldown cable': 'lat-pulldown', 'lat pulldown machine': 'lat-pulldown', 'lat pulldown close grip cable': 'close-grip-pulldown', 'straight arm lat pulldown cable': 'straight-arm-pulldown', 'pull up': 'pull-up', 'chin up': 'chin-up', 'pull up assisted': 'assisted-pull-up', 'face pull cable': 'face-pull', 'shrug barbell': 'barbell-shrug', 'shrug dumbbell': 'dumbbell-shrug', 'bicep curl barbell': 'barbell-curl', 'bicep curl dumbbell': 'dumbbell-curl', 'bicep curl cable': 'cable-curl', 'hammer curl dumbbell': 'hammer-curl', 'ez bar biceps curl': 'ez-bar-curl', 'preacher curl barbell': 'preacher-curl', 'incline curl dumbbell': 'incline-dumbbell-curl', 'seated incline curl dumbbell': 'incline-dumbbell-curl', 'concentration curl dumbbell': 'concentration-curl', 'triceps pushdown': 'triceps-pushdown', 'triceps pushdown cable straight bar': 'triceps-pushdown', 'triceps rope pushdown': 'rope-pushdown', 'triceps extension dumbbell': 'overhead-dumbbell-extension', 'triceps extension cable': 'overhead-cable-extension', 'skullcrusher barbell': 'skull-crusher', 'bench press close grip barbell': 'close-grip-bench-press', 'triceps dip': 'parallel-bar-dip', 'chest dip': 'parallel-bar-dip', 'triceps dip assisted': 'assisted-dip', 'bench dip': 'bench-dip', 'leg press': 'leg-press', 'leg press machine': 'leg-press', 'hack squat machine': 'hack-squat', 'hack squat': 'hack-squat', 'leg extension machine': 'leg-extension', 'lying leg curl machine': 'lying-leg-curl', 'seated leg curl machine': 'seated-leg-curl', 'hip thrust barbell': 'hip-thrust', 'hip thrust machine': 'machine-hip-thrust', 'hip abductor machine': 'machine-hip-abduction', 'hip abduction machine': 'machine-hip-abduction', 'hip adductor machine': 'machine-hip-adduction', 'hip adduction machine': 'machine-hip-adduction', 'standing calf raise machine': 'standing-calf-raise', 'seated calf raise machine': 'seated-calf-raise', 'seated calf raise plate loaded': 'seated-calf-raise', 'bulgarian split squat': 'bulgarian-split-squat', 'goblet squat kettlebell': 'goblet-squat', 'lunge dumbbell': 'walking-lunge', 'walking lunge dumbbell': 'walking-lunge', 'running treadmill': 'treadmill-run', treadmill: 'treadmill-run', 'cycling indoor': 'bike-steady', cycling: 'bike-steady', 'elliptical machine': 'elliptical-steady', 'rowing machine': 'rowing-steady', 'hanging leg raise': 'hanging-leg-raise', 'cable crunch': 'cable-crunch', 'crunch machine': 'machine-crunch', 'ab wheel': 'ab-wheel-rollout', 'kettlebell swing': 'kettlebell-swing', 'farmers walk': 'farmers-walk' }
const exact = new Map(BUILTIN.map(e => [norm(e.nameEn), e.id]))
export function matchName(name: string, custom: Exercise[] = []): string | null {
  const n = norm(name.replace(/['’]/g, '')), c = custom.find(e => norm(e.name) === norm(name) || norm(e.nameEn) === norm(name))
  if (c) return c.id
  if (ALIAS[n]) return ALIAS[n]
  if (exact.has(n)) return exact.get(n)!
  const m = name.match(/^(.*?)\s*\((.*?)\)\s*$/)
  if (m) { const flip = norm(`${m[2]} ${m[1]}`); if (exact.has(flip)) return exact.get(flip)! }
  return null
}
const GUESS: [RegExp, Group, Muscle][] = [[/tricep|pushdown|skull|dip/, 'triceps', 'triceps'], [/leg curl|hamstring|romanian|stiff|nordic|good morning/, 'hamstrings', 'hamstrings'], [/wrist|forearm|grip/, 'forearms', 'forearms'], [/curl|bicep/, 'biceps', 'biceps'], [/calf|calves/, 'calves', 'calves'], [/glute|hip thrust|kickback/, 'glutes', 'glutes'], [/shoulder|overhead|lateral raise|front raise|delt|military/, 'shoulders', 'delt_side'], [/squat|leg press|lunge|leg extension|step up/, 'quads', 'quads'], [/row|pulldown|pull up|lat|deadlift|back|shrug/, 'back', 'mid_back'], [/bench|chest|fly|push up|pec/, 'chest', 'chest_mid'], [/crunch|plank|ab|sit up|core|twist|leg raise/, 'core', 'abs']]
export const guessGroup = (name: string): [Group, Muscle] => { const g = GUESS.find(x => x[0].test(norm(name))); return g ? [g[1], g[2]] : ['cardio', 'full_body'] }
export function blankExercise(p: Partial<Exercise>): Exercise {
  const rx = { sets: '3', reps: '8–12', time: 'không áp dụng', rest: '90 giây' }
  return { id: 'custom-' + uid(), name: '', nameEn: '', group: 'chest', primary: ['chest_mid'], secondary: [], equipment: ['none'], difficulty: 1, type: 'compound', pattern: 'push', log: 'weight_reps', unilateral: false, steps: [], breathing: '', mistakes: [], safety: '', bail: null, prescription: { strength: rx, muscle: rx, fatloss: rx, health: rx }, alternatives: [], easier: null, harder: null, illustration: 'muscle', volumeFactor: 1, assisted: false, needsCoach: false, loadedCarry: false, custom: true, ...p }
}
/** Ghi dữ liệu nhập. Buổi đã có (cùng giờ bắt đầu và tên) được bỏ qua nên nhập lại không bị nhân đôi. */
export async function commitImport(p: ParsedImport, mapping: Record<string, string | null>) {
  const created: Exercise[] = [], ids: Record<string, string> = {}
  for (const n of p.names) {
    if (mapping[n]) { ids[n] = mapping[n]!; continue }
    const ss = p.workouts.flatMap(w => w.sets.filter(s => s.name === n)), [group, m] = guessGroup(n)
    const log = ss.some(s => s.kg && s.reps) ? 'weight_reps' : ss.some(s => s.reps) ? 'reps' : ss.some(s => s.meters) ? 'distance' : 'time'
    const e = blankExercise({ name: n, nameEn: n, group, primary: [m], log, type: group === 'cardio' ? 'cardio' : 'compound', pattern: group === 'cardio' ? 'cardio' : ['back', 'biceps', 'forearms'].includes(group) ? 'pull' : ['quads', 'calves'].includes(group) ? 'squat' : ['hamstrings', 'glutes'].includes(group) ? 'hinge' : group === 'core' ? 'core' : 'push' })
    created.push(e); ids[n] = e.id
  }
  let added = 0, dup = 0
  await db.transaction('rw', db.workouts, db.customExercises, async () => {
    const have = new Set((await db.workouts.toArray()).map(w => `${w.startedAt}|${w.name}`))
    const out: Workout[] = []
    for (const w of p.workouts) {
      if (have.has(`${w.startedAt}|${w.name}`)) { dup++; continue }
      const entries: WEntry[] = []
      for (const s of w.sets) {
        const id = ids[s.name]; let e = entries[entries.length - 1]
        if (!e || e.exerciseId !== id) { e = entries.find(x => x.exerciseId === id && !!s.superset) ?? { id: uid(), exerciseId: id, section: 'main', supersetId: s.superset ? `${w.startedAt}-${s.superset}` : null, repMin: 8, repMax: 12, restSec: 90, sets: [], note: s.note }; if (!entries.includes(e)) entries.push(e) }
        e.sets.push(mkSet({ type: s.type, kg: s.kg, reps: s.reps, sec: s.sec, meters: s.meters, rpe: s.rpe, done: true, doneAt: w.startedAt }))
      }
      out.push({ id: uid(), name: w.name, startedAt: w.startedAt, finishedAt: w.finishedAt, status: 'done', programId: null, dayId: null, gymId: null, deload: false, entries, restEndsAt: null, restTotal: 0, note: w.note, source: p.source }); added++
    }
    const used = new Set(out.flatMap(w => w.entries.map(e => e.exerciseId)))
    await db.customExercises.bulkPut(created.filter(e => used.has(e.id))); await db.workouts.bulkPut(out)
  })
  return { added, dup, created: created.length }
}
export function downloadBlob(name: string, b: Blob) {
  const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000)
}
export const download = (name: string, text: string, type: string) => downloadBlob(name, new Blob([text], { type }))
/** Tải bản sao lưu về máy và nhớ thời điểm để biết khi nào cần nhắc lại */
export async function saveBackup() {
  const now = Date.now(), text = JSON.stringify(await exportJSON())
  download(`so-tap-${dayKey(now)}.json`, text, 'application/json'); await patchSettings({ lastExportAt: now, backupSnoozeUntil: null })
}
