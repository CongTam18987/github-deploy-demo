import { afterEach, describe, expect, it } from 'vitest'
import * as X from './boxing'
import * as L from './logic'
import { BUILTIN, COMBOS, getEx, isMirrored, PROGRAMS, setStance, sideText } from './data'
import { DEFAULT_SETTINGS, GYM_PRESETS } from './db'
import { toCSV } from './backup'
import type { Gym, WEntry, Workout } from '../types'

const gym = (k = 'full') => ({ id: 'g', name: k, ...GYM_PRESETS.find(p => p.key === k)!.gym }) as Gym
const ctx = (k = 'full', history: Workout[] = []): L.Ctx => ({ gym: gym(k), settings: DEFAULT_SETTINGS, history })
const entry = (id: string, secs: number[], done = true): WEntry => ({ id: id, exerciseId: id, section: 'main', supersetId: null, repMin: 180, repMax: 180, restSec: 60, note: '', sets: secs.map(sec => L.mkSet({ sec, done })) })
const wo = (...entries: WEntry[]): Workout => ({ id: 'w', name: 'x', startedAt: Date.now() - 36e5, finishedAt: Date.now() - 18e5, status: 'done', programId: null, dayId: null, gymId: null, deload: false, entries, restEndsAt: null, restTotal: 0, note: '' })
const plan = X.mkPlan([180, 180, 180], 60)
afterEach(() => setStance('orthodox'))

describe('đồng hồ hiệp', () => {
  it('đi đúng pha: chuẩn bị, hiệp, nghỉ, xong; không nghỉ sau hiệp cuối', () => {
    expect(X.phaseAt(plan, 0)).toMatchObject({ phase: 'prep', round: 0, left: X.PREP })
    const t = X.PREP * 1000
    expect(X.phaseAt(plan, t)).toMatchObject({ phase: 'work', round: 0, left: 180, total: 180 })
    expect(X.phaseAt(plan, t + 180_000)).toMatchObject({ phase: 'rest', round: 0, left: 60 })
    expect(X.phaseAt(plan, t + 240_000)).toMatchObject({ phase: 'work', round: 1 })
    expect(X.phaseAt(plan, t + 660_000)).toMatchObject({ phase: 'done', left: 0 })
  })
  it('trang bị treo lâu: nhảy tới đúng chỗ và đếm đủ hiệp đã qua', () => {
    expect(X.finished(plan, (X.PREP + 180 + 60 + 180 + 5) * 1000)).toBe(2); expect(X.finished(plan, 9e9)).toBe(3); expect(X.finished(plan, 0)).toBe(0)
  })
  it('kết thúc hiệp sớm ghi đúng số giây thật rồi sang nghỉ', () => {
    const ms = (X.PREP + 75) * 1000, p = X.cutPhase(plan, ms)
    expect(p.works).toEqual([75, 180, 180]); expect(X.phaseAt(p, ms)).toMatchObject({ phase: 'rest', round: 0, left: 60 }); expect(X.finished(p, ms)).toBe(1); expect(plan.works[0]).toBe(180)
  })
  it('bỏ qua chuẩn bị và giờ nghỉ', () => {
    expect(X.phaseAt(X.cutPhase(plan, 3000), 3000)).toMatchObject({ phase: 'work', round: 0, left: 180 })
    const ms = (X.PREP + 190) * 1000; expect(X.phaseAt(X.cutPhase(plan, ms), ms)).toMatchObject({ phase: 'work', round: 1, left: 180 })
  })
  it('không có giờ nghỉ thì vào thẳng hiệp sau', () => expect(X.phaseAt(X.mkPlan([60, 60], 0), (X.PREP + 60) * 1000)).toMatchObject({ phase: 'work', round: 1 }))
})
describe('gọi combo', () => {
  it('không gọi lúc vừa vào hiệp và 4 giây cuối, hai lần liền khác nhau', () => {
    expect(X.callAt(0, 180, 8, 0, 20)).toBeNull(); expect(X.callAt(177, 180, 8, 0, 20)).toBeNull()
    for (const n of [2, 3, 5, 6, 14, 20]) { const a = Array.from({ length: 20 }, (_, i) => X.callAt(2 + i * 8, 180, 8, 1, n)!.pick); expect(a.every((x, i) => x >= 0 && x < n && (!i || x !== a[i - 1]))).toBe(true); expect(new Set(a).size).toBe(n) }
  })
  it('đọc thành lời', () => expect(X.comboSay(['1', '2b', 'sr', '3'])).toBe('một, hai thân, né, ba'))
  it('mọi ký hiệu trong combo có tên, lời đọc và bài hướng dẫn', () => { for (const c of COMBOS) for (const t of c.seq) { expect(X.TOKENS[t], t).toBeTruthy(); expect(BUILTIN.some(e => e.id === X.TOKENS[t].ex), t).toBe(true) } })
})
describe('thuận tay', () => {
  it('đổi chữ trái, phải và lật hình', () => {
    expect(sideText('tay {lead}, tay {rear}', 'orthodox')).toBe('tay trái, tay phải'); expect(getEx('boxing-stance').steps[0]).toContain('chân trái lên trước'); expect(isMirrored('boxing-jab')).toBe(false)
    setStance('southpaw'); expect(getEx('boxing-stance').steps[0]).toContain('chân phải lên trước'); expect(isMirrored('boxing-jab')).toBe(true); expect(isMirrored('push-up')).toBe(false)
  })
  it('không còn chỗ điền nào lọt ra màn hình', () => { expect(JSON.stringify([BUILTIN, COMBOS])).not.toMatch(/\{(lead|rear)\}/); setStance('southpaw'); expect(JSON.stringify([BUILTIN, COMBOS])).not.toMatch(/\{(lead|rear)\}/) })
})
describe('boxing không lẫn vào số liệu tạ', () => {
  const w = wo(entry('boxing-shadow', [180, 180, 75]), entry('boxing-jab', [120], false))
  it('đếm hiệp và phút riêng', () => { expect(X.boxingStats([w])).toEqual({ rounds: 3, sec: 435 }); expect(L.workoutSets(w)).toBe(0); expect(L.workoutVolume(w)).toBe(0) })
  it('không tạo kỷ lục, không tính hiệp nhóm cơ, không gợi ý tăng', () => { expect(L.computePRs([w, { ...w, id: 'w2', startedAt: Date.now() }]).events).toEqual([]); expect(Object.values(L.weekSets([w])).every(n => n === 0)).toBe(true); expect(L.suggestNext([w.entries[0]], gym(), 'kg')).toBeNull() })
  it('xuất CSV vẫn có hiệp boxing', () => expect(toCSV([w])).toContain('Đấm gió'))
})
describe('giáo án boxing', () => {
  const P = PROGRAMS.filter(p => p.days.some(d => d.items.some(i => i.exerciseId.startsWith('boxing-'))))
  it('có 3 giáo án, tập được ở mọi nơi', () => { expect(P).toHaveLength(3); for (const p of P) for (const g of GYM_PRESETS) for (const d of p.days) { const f = L.fitDay(d, gym(g.key), 'muscle', 1); expect(f.every(x => x.ex), `${p.id} ${g.key} ${d.name}`).toBe(true); expect(new Set(f.map(x => x.ex!.id)).size).toBe(f.length) } })
  it('thiếu bao cát thì thay bằng bài boxing khác, giữ thời gian hiệp', () => { const p = P.find(x => x.id === 'boxing-beginner-8w')!; for (const d of p.days) for (const x of L.fitDay(d, gym('none'), 'muscle', 1)) if (x.from?.equipment.includes('heavy_bag')) { expect(x.ex!.type).toBe('boxing'); expect(x.it.repMin).toBe(120) } })
  it('buổi boxing có khởi động và giãn cơ', () => { const p = P.find(x => x.id === 'boxing-home-3')!, w = L.workoutFromDay(p, p.days[0], ctx('none')); expect(w.entries.filter(e => e.section === 'warmup').length).toBeGreaterThan(0); expect(w.entries.filter(e => e.section === 'cooldown').length).toBeGreaterThan(0) })
  it('hiệp cắt ngắn lần trước không làm ngắn hiệp lần này', () => expect(L.buildEntry(getEx('boxing-shadow'), { sets: 2, repMin: 180, repMax: 180, restSec: 60 }, ctx('none', [wo(entry('boxing-shadow', [37]))])).sets.map(s => s.sec)).toEqual([180, 180]))
  it('đổi mục tiêu không đổi thời gian hiệp', () => { const p = P.find(x => x.id === 'gym-boxing-4')!, q = L.retarget(p, p, 'fatloss', 2); expect(q.days[1]).toEqual(p.days[1]); expect(q.days[0]).not.toEqual(p.days[0]) })
  it('bài cardio thiếu máy không bị đổi thành đòn đấm', () => expect(L.substitutes(getEx('treadmill-run'), gym('none'), [], 4).every(e => e.type !== 'boxing')).toBe(true))
  it('có bao cát mà không có tạ thì đề xuất boxing', () => expect(L.recommendProgram({ level: 1, daysPerWeek: 3 }, gym('boxing')).id).toBe('boxing-beginner-8w'))
})
