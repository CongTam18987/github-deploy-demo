import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { BUILTIN, PROGRAMS, available, getEx, search, norm } from './data'
import * as L from './logic'
import { db, DEFAULT_SETTINGS, GYM_PRESETS, seed, resetAll } from './db'
import { commitImport, exportJSON, matchName, parseBackup, parseImport, restoreJSON, toCSV, parseCSV } from './backup'
import type { Gym, Settings, WEntry, WSet, Workout } from '../types'

const gym = (k = 'full'): Gym => ({ id: 'g', name: 'g', ...GYM_PRESETS.find(p => p.key === k)!.gym })
const S: Settings = { ...DEFAULT_SETTINGS, autoWarmup: false }
const set = (kg: number | null, reps: number | null, p: Partial<WSet> = {}) => L.mkSet({ kg, reps, done: true, ...p })
const entry = (id: string, sets: WSet[], p: Partial<WEntry> = {}): WEntry => ({ id: L.uid(), exerciseId: id, section: 'main', supersetId: null, repMin: 8, repMax: 12, restSec: 90, sets, note: '', ...p })
const wo = (at: number, entries: WEntry[], p: Partial<Workout> = {}): Workout => ({ id: L.uid(), name: 'B', startedAt: at, finishedAt: at, status: 'done', programId: null, dayId: null, gymId: 'g', deload: false, entries, restEndsAt: null, restTotal: 0, note: '', ...p })

describe('tìm kiếm', () => {
  it('không phân biệt dấu, tìm được Việt và Anh', () => {
    expect(norm('Đẩy ngực')).toBe('day nguc')
    for (const s of ['đẩy ngực tạ đòn ghế phẳng', 'day nguc ta don ghe phang', 'barbell bench press']) expect(search(BUILTIN, s)[0].id).toBe('bench-press')
    expect(search(BUILTIN, 'hit dat')[0].id).toBe('push-up')
  })
})
describe('1RM, khối lượng, kỷ lục', () => {
  it('Epley', () => { expect(L.epley(100, 1)).toBe(100); expect(L.epley(100, 10)).toBeCloseTo(133.33, 1) })
  it('khởi động không tính khối lượng và kỷ lục', () => {
    const w = wo(1000, [entry('bench-press', [set(200, 5, { type: 'warmup' }), set(60, 10), set(60, 10, { done: false })])])
    expect(L.workoutVolume(w)).toBe(600)
    expect(L.computePRs([w]).best.get('bench-press')!.kg!.value).toBe(60)
  })
  it('hai tạ đơn và tập từng bên nhân hệ số', () => {
    expect(L.workoutVolume(wo(1, [entry('dumbbell-bench-press', [set(20, 10)])]))).toBe(400)
    expect(L.workoutVolume(wo(1, [entry('dumbbell-row', [set(20, 10)])]))).toBe(400)
    expect(L.workoutVolume(wo(1, [entry('assisted-dip', [set(20, 10)])]))).toBe(0)
  })
  it('sự kiện kỷ lục chỉ từ lần thứ hai', () => {
    const r = L.computePRs([wo(1, [entry('back-squat', [set(60, 5)])]), wo(2, [entry('back-squat', [set(70, 5)])])])
    expect(r.events.map(e => e.key).sort()).toEqual(['e1rm', 'kg'])
  })
})
describe('tăng tạ', () => {
  const s = (id: string, sets: WSet[], g = gym(), u: 'kg' | 'lb' = 'kg', max = 12) => L.suggestNext(entry(id, sets, { repMax: max }), g, u)
  it('thân trên +2,5, thân dưới +5', () => {
    expect(s('bench-press', [set(60, 12), set(60, 12)])!.kg).toBeCloseTo(62.5)
    expect(s('back-squat', [set(100, 12), set(100, 13)])!.kg).toBeCloseTo(105)
  })
  it('thiếu lần hoặc bỏ hiệp thì không đề xuất', () => {
    expect(s('bench-press', [set(60, 12), set(60, 11)])).toBeNull()
    expect(s('bench-press', [set(60, 12), set(60, 12, { done: false })])).toBeNull()
  })
  it('làm tròn theo tạ của phòng gym', () => {
    expect(s('bench-press', [set(60, 12)], { ...gym(), plates: [20, 10, 5] })!.kg).toBeCloseTo(70)
    expect(s('dumbbell-curl', [set(8, 12)], { ...gym(), dumbbells: [4, 8, 12] })!.kg).toBeCloseTo(12)
    expect(s('dumbbell-curl', [set(12, 12)], { ...gym(), dumbbells: [4, 8, 12] })!.kind).toBe('reps')
  })
  it('đơn vị lb', () => {
    const g = { ...gym(), barKg: 45 / L.LB, plates: [45, 25, 10, 5, 2.5].map(x => x / L.LB) }
    expect(L.toUnit(s('bench-press', [set(135 / L.LB, 12)], g, 'lb')!.kg!, 'lb')).toBe(140)
  })
  it('máy hỗ trợ thì giảm mức hỗ trợ; bài không tạ gợi ý bài khó hơn', () => {
    expect(s('assisted-pull-up', [set(30, 12)])!.kg).toBeCloseTo(25)
    expect(s('push-up', [set(null, 15)])!.exerciseId).toBe('diamond-push-up')
  })
})
describe('bánh tạ và khởi động', () => {
  it('tính bánh tạ', () => {
    expect(L.calcPlates(100, 20, [25, 20, 15, 10, 5, 2.5, 1.25])).toEqual({ perSide: [25, 15], total: 100, exact: true })
    expect(L.calcPlates(101, 20, [20, 10, 2.5])).toMatchObject({ total: 100, exact: false })
    expect(L.calcPlates(32, 20, [4, 3]).perSide).toEqual([3, 3])
  })
  it('hiệp khởi động tăng dần và nhẹ hơn hiệp chính', () => {
    const w = L.warmupSets(getEx('bench-press'), gym(), 'kg', 100).map(x => x.kg)
    expect(w).toEqual([20, 50, 70, 85])
    expect(L.warmupSets(getEx('bench-press'), gym(), 'kg', 20)).toEqual([])
  })
})
describe('giáo án và thay bài', () => {
  it('mọi giáo án tập được với mọi hồ sơ mẫu, không dùng bài thiếu dụng cụ', () => {
    for (const k of ['full', 'small', 'dumbbell', 'none']) for (const p of PROGRAMS) for (const d of p.days) {
      const w = L.workoutFromDay(p, d, { gym: gym(k), settings: S, history: [] })
      expect(w.entries.length, `${k}/${d.id}`).toBeGreaterThanOrEqual(k === 'none' ? 3 : 4)
      for (const e of w.entries) { expect(available(getEx(e.exerciseId), gym(k))).toBe(true); for (const s of e.sets) { const ex = getEx(e.exerciseId); if (ex.log === 'weight_reps') expect(s.kg).toBeGreaterThan(0) } }
      expect(new Set(w.entries.map(e => e.exerciseId)).size).toBe(w.entries.length)
    }
  })
  it('mọi bài đều có gợi ý thay ở phòng đầy đủ', () => { for (const e of BUILTIN) { const s = L.substitutes(e, gym(), []); expect(s.length, e.id).toBe(4); expect(s.every(x => available(x, gym()))).toBe(true) } })
  it('tuần và giai đoạn của giáo án 8 tuần', () => {
    const p = PROGRAMS.find(p => p.id === 'beginner-8w')!, hist = Array.from({ length: 7 }, (_, i) => wo(i, [], { programId: p.id, dayId: p.days[i % 3].id }))
    expect(L.programWeek(p, hist)).toBe(3); expect(L.itemSets(p, p.days[0].items[0], 1)).toBe(2); expect(L.itemSets(p, p.days[0].items[0], 6)).toBe(4); expect(L.nextDay(p, hist)!.id).toBe(p.days[1].id)
  })
  it('điền lại kg và số lần buổi trước', () => {
    const h = [wo(1, [entry('bench-press', [set(60, 10), set(55, 9)])])]
    const e = L.buildEntry(getEx('bench-press'), { sets: 3, repMin: 6, repMax: 10, restSec: 90 }, { gym: gym(), settings: S, history: h })
    expect(e.sets.map(s => [s.kg, s.reps])).toEqual([[60, 10], [55, 9], [55, 9]])
  })
  it('tập nhanh vừa thời gian ở mọi hồ sơ', () => { for (const k of ['full', 'small', 'dumbbell', 'none']) for (const m of [20, 30, 45, 60]) for (const f of ['auto', 'full', 'upper', 'lower'] as const) { const w = L.quickWorkout(m, f, { gym: gym(k), settings: { ...S, autoWarmup: true }, history: [] }); expect(w.entries.filter(e => e.section === 'main').length, `${k}${m}${f}`).toBeGreaterThan(0); expect(L.workoutSeconds(w.entries)).toBeLessThanOrEqual(m * 60 + 60) } })
  it('đề xuất theo dụng cụ và số buổi', () => {
    expect(L.recommendProgram({ level: 1, daysPerWeek: 3 }, gym()).id).toBe('beginner-8w'); expect(L.recommendProgram({ level: 2, daysPerWeek: 4 }, gym()).id).toBe('upper-lower-4')
    expect(L.recommendProgram({ level: 2, daysPerWeek: 6 }, gym()).id).toBe('ppl-6'); expect(L.recommendProgram({ level: 3, daysPerWeek: 6 }, gym('none')).id).toBe('home-3')
  })
})
describe('tuần, hồi phục, giảm tải', () => {
  const now = new Date(2026, 5, 17, 12).getTime()
  it('chuỗi tuần tập', () => { expect(L.weekStreak([0, 7, 14].map(d => wo(now - d * L.DAY, [])), now)).toBe(3); expect(L.weekStreak([7, 21].map(d => wo(now - d * L.DAY, [])), now)).toBe(1) })
  it('số hiệp: cơ chính 1, cơ phụ 0,5', () => { const r = L.weekSets([wo(now, [entry('bench-press', [set(60, 8), set(60, 8)])])], now); expect(r.chest).toBe(2); expect(r.triceps).toBe(1) })
  it('hồi phục giảm sau tập, tăng theo thời gian, sửa được', () => {
    const w = (h: number) => [wo(now - h * 3.6e6, [entry('bench-press', [1, 2, 3, 4].map(() => set(60, 8, { rpe: 9 })))])]
    const a = L.recovery(w(1), [], now).chest.percent, b = L.recovery(w(30), [], now).chest.percent
    expect(a).toBeLessThan(b); expect(L.recovery(w(120), [], now).chest.percent).toBe(100)
    expect(L.recovery(w(1), [{ group: 'chest', percent: 90, at: now }], now).chest).toMatchObject({ percent: 90, edited: true })
  })
  it('đề xuất giảm tải theo tuần và theo thành tích, tôn trọng lựa chọn để sau', () => {
    const ws = Array.from({ length: 6 }, (_, i) => [wo(now - (7 * (i + 1)) * L.DAY, []), wo(now - (7 * (i + 1) - 1) * L.DAY, [])]).flat()
    expect(L.deloadAdvice(ws, { ...S, level: 2 }, now)).not.toBeNull(); expect(L.deloadAdvice(ws, { ...S, level: 2, deloadSnoozeUntil: now + 1 }, now)).toBeNull()
    const drop = [100, 95, 90].map((k, i) => wo(now - (9 - i * 3) * L.DAY, [entry('back-squat', [set(k, 5)])])); expect(L.deloadAdvice(drop, S, now)!.reason).toContain('giảm hai buổi')
  })
})
describe('sao lưu và CSV', () => {
  beforeEach(async () => { await resetAll() })
  it('xuất JSON, xóa, nhập lại giống hệt', async () => {
    await seed()
    await db.workouts.put(wo(5, [entry('bench-press', [set(60, 8)])])); await db.favorites.put({ exerciseId: 'push-up' }); await db.notes.put({ exerciseId: 'leg-press', text: 'x', seat: '4', machine: '2', updatedAt: 1 })
    await db.body.put({ id: 'b', date: 1, weight: 70, waist: null, chest: null, hip: null, arm: null, thigh: null }); await db.settings.update('app', { unit: 'lb', onboarded: true })
    const a = await exportJSON(); await resetAll(); expect(await db.workouts.count()).toBe(0)
    await restoreJSON(parseBackup(JSON.stringify(a))); expect((await exportJSON()).data).toEqual(a.data)
  })
  it('từ chối tệp sai và giữ dữ liệu cũ', async () => { expect(() => parseBackup('abc')).toThrow(); expect(() => parseBackup('{"app":"x"}')).toThrow(); expect(() => parseBackup('{"app":"so-tap","version":1,"data":{}}')).toThrow() })
  it('CSV thoát ký tự đúng', () => { const r = parseCSV(toCSV([wo(5, [entry('bench-press', [set(60, 8)], { note: 'a,"b"\nc' })], { name: '=1+1' })])); expect(r).toHaveLength(2); expect(r[1][14]).toBe('a,"b"\nc'); expect(r[1][3]).toBe("'=1+1") })
  it('nhập Strong', async () => {
    const t = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2023-01-05 18:00:00,"Push, A",1h 5m,Bench Press (Barbell),W,20,10,0,0,,,\n2023-01-05 18:00:00,"Push, A",1h 5m,Bench Press (Barbell),1,100,5,0,0,,,8\n2023-01-05 18:00:00,"Push, A",1h 5m,My Weird Curl,1,30,10,0,0,,,\n'
    const p = parseImport(t, 'lb'); expect(p.needsUnit).toBe(true); expect(p.source).toBe('Strong'); expect(matchName('Bench Press (Barbell)')).toBe('bench-press')
    const m = Object.fromEntries(p.names.map(n => [n, matchName(n)])); expect(await commitImport(p, m)).toEqual({ added: 1, dup: 0, created: 1 }); expect((await commitImport(p, m)).dup).toBe(1)
    const w = (await db.workouts.toArray())[0]; expect(w.entries[0].sets[0].type).toBe('warmup'); expect(w.entries[0].sets[1].kg).toBeCloseTo(45.36, 1); expect(w.finishedAt! - w.startedAt).toBe(65 * 60000)
  })
  it('nhập Hevy', async () => {
    const t = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n"Legs","22 Dec 2023, 08:17","22 Dec 2023, 09:20","","Squat (Barbell)","","",0,"normal",100,5,,,8.5\n"Legs","22 Dec 2023, 08:17","22 Dec 2023, 09:20","","Plank","","",0,"normal",,,,60,\n'
    const p = parseImport(t); expect(p.source).toBe('Hevy'); expect(p.workouts[0].startedAt).toBe(new Date(2023, 11, 22, 8, 17).getTime())
    const r = await commitImport(p, Object.fromEntries(p.names.map(n => [n, matchName(n)]))); expect(r).toEqual({ added: 1, dup: 0, created: 0 })
  })
  it('bảng tên Strong/Hevy chỉ trỏ tới bài có thật', () => { for (const n of ['Squat (Barbell)', 'Lat Pulldown (Cable)', 'Leg Press', 'Lateral Raise (Dumbbell)', 'Farmer’s Walk', 'Running (Treadmill)']) expect(getEx(matchName(n)!).name).not.toBe('Bài đã xóa') })
  it('giáo án khớp dụng cụ và mục tiêu (UAT 1, 2)', () => {
    expect(L.recommendProgram({ level: 1, daysPerWeek: 3 }, gym('dumbbell')).id).toBe('dumbbell-3')
    const o = PROGRAMS.find(p => p.id === 'dumbbell-3')!; expect(L.programFit(o, gym('dumbbell'))).toEqual({ ok: 19, total: 19 })
    for (const goal of ['muscle', 'strength', 'fatloss', 'health'] as const) for (const p of PROGRAMS) { const n = L.retarget(p, p, goal, 2); expect(L.retarget(n, p, 'muscle', 2), p.id).toEqual(p) }
    const cut = L.retarget(o, o, 'fatloss', 1).days[0].items[0]; expect([cut.repMin, cut.repMax]).toEqual([10, 15])
    const own = structuredClone(o); own.days[0].items[0].repMin = 5; expect(L.retarget(own, o, 'fatloss', 1).days[0].items[0]).toEqual(own.days[0].items[0])
  })
})
