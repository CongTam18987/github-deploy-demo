import { retarget } from './logic'
import Dexie, { type Table } from 'dexie'
import type { BodyLog, ExNote, Exercise, Gym, Program, RecoveryOverride, Settings, Workout } from '../types'
import { EQUIPMENT, PROGRAMS } from './data'

class GymDB extends Dexie {
  settings!: Table<Settings, string>
  favorites!: Table<{ exerciseId: string }, string>
  customExercises!: Table<Exercise, string>
  gyms!: Table<Gym, string>
  programs!: Table<Program, string>
  workouts!: Table<Workout, string>
  notes!: Table<ExNote, string>
  body!: Table<BodyLog, string>
  recovery!: Table<RecoveryOverride, string>
  constructor() {
    super('so-tap')
    this.version(1).stores({ settings: 'id', favorites: 'exerciseId', customExercises: 'id', gyms: 'id', programs: 'id', workouts: 'id, startedAt, status', notes: 'exerciseId', body: 'id, date', recovery: 'group' })
  }
}
export const db = new GymDB()
export const TABLES = ['settings', 'favorites', 'customExercises', 'gyms', 'programs', 'workouts', 'notes', 'body', 'recovery'] as const

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
const range = (a: number, b: number, s: number) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s)
export const GYM_PRESETS: { key: string; name: string; desc: string; gym: Omit<Gym, 'id' | 'name'> }[] = [
  { key: 'full', name: 'Phòng gym đầy đủ', desc: 'Tạ tự do, máy, cáp, cardio', gym: { equipment: EQUIPMENT.map(e => e.id).filter(id => !['none', 'sled', 'heavy_bag', 'boxing_gloves'].includes(id)), barKg: 20, plates: PLATES, dumbbells: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, ...range(12.5, 40, 2.5)], kettlebells: [4, 8, 12, 16, 20, 24, 28, 32], stackStep: 5 } },
  { key: 'small', name: 'Phòng tập nhỏ', desc: 'Rack, tạ đòn, tạ đơn, ghế và một máy cáp', gym: { equipment: ['barbell', 'dumbbell', 'plates', 'ez_bar', 'power_rack', 'bench_flat', 'bench_incline', 'cable', 'lat_pulldown', 'pullup_bar', 'treadmill', 'bike', 'band'], barKg: 20, plates: [20, 15, 10, 5, 2.5, 1.25], dumbbells: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24], kettlebells: [], stackStep: 5 } },
  { key: 'dumbbell', name: 'Ở nhà có tạ đơn', desc: 'Tạ đơn, ghế và dây kháng lực', gym: { equipment: ['dumbbell', 'bench_flat', 'bench_incline', 'band'], barKg: 20, plates: [], dumbbells: [2, 4, 6, 8, 10, 12, 15, 20], kettlebells: [], stackStep: 5 } },
  { key: 'boxing', name: 'Nơi tập boxing', desc: 'Bao cát, găng và dây nhảy', gym: { equipment: ['heavy_bag', 'boxing_gloves', 'jump_rope'], barKg: 20, plates: [], dumbbells: [], kettlebells: [], stackStep: 5 } },
  { key: 'none', name: 'Ở nhà, không dụng cụ', desc: 'Chỉ dùng trọng lượng cơ thể', gym: { equipment: [], barKg: 20, plates: [], dumbbells: [], kettlebells: [], stackStep: 5 } },
]
export const DEFAULT_SETTINGS: Settings = { id: 'app', onboarded: false, goal: 'muscle', level: 1, daysPerWeek: 3, unit: 'kg', theme: 'system', activeGymId: 'gym-default', activeProgramId: null, sound: true, vibrate: true, wakeLock: true, autoWarmup: true, lastExportAt: null, backupRemind: true, backupSnoozeUntil: null, restNotify: false, stance: 'orthodox', boxCall: 'show', boxLevel: 1, boxGap: 8, boxRound: { rounds: 3, work: 180, rest: 60, ex: 'boxing-shadow' }, deloadUntil: null, deloadSnoozeUntil: null, lastDeloadAt: null }

/** Tạo bản ghi nền khi mở app lần đầu. Không tạo dữ liệu tập giả. */
export async function seed() {
  await db.transaction('rw', db.settings, db.gyms, db.programs, async () => {
    if (!(await db.settings.get('app'))) await db.settings.put(DEFAULT_SETTINGS)
    if (!(await db.gyms.count())) await db.gyms.put({ id: 'gym-default', name: GYM_PRESETS[0].name, ...GYM_PRESETS[0].gym })
    for (const p of PROGRAMS) if (!(await db.programs.get(p.id))) await db.programs.put(p)
    await syncPrograms()
  })
}
/** Số lần và giờ nghỉ của giáo án có sẵn đi theo mục tiêu đang chọn */
async function syncPrograms() {
  const s = await db.settings.get('app'); if (!s) return
  for (const o of PROGRAMS) { const p = await db.programs.get(o.id); if (!p) continue; const n = retarget(p, o, s.goal, s.level); if (JSON.stringify(n) !== JSON.stringify(p)) await db.programs.put(n) }
}
export const patchSettings = (p: Partial<Settings>) => db.transaction('rw', db.settings, db.programs, async () => { await db.settings.update('app', p); if (p.goal || p.level) await syncPrograms() })
/** Thêm dụng cụ mà chưa có mức tạ nào thì điền bộ thông dụng, nếu không app không gợi ý được mức tạ. */
export function withLoads<T extends Omit<Gym, 'id' | 'name'>>(g: T): T {
  const f = GYM_PRESETS[0].gym, has = (...x: string[]) => x.some(e => g.equipment.includes(e))
  return { ...g, dumbbells: has('dumbbell') && !g.dumbbells.length ? GYM_PRESETS[2].gym.dumbbells : g.dumbbells, kettlebells: has('kettlebell') && !g.kettlebells.length ? f.kettlebells : g.kettlebells, plates: has('barbell', 'ez_bar', 'trap_bar', 'smith', 'plates') && !g.plates.length ? f.plates : g.plates }
}
/** Mọi thay đổi trong buổi tập ghi thẳng vào IndexedDB, nên thoát app giữa chừng không mất. */
export const mutateWorkout = (id: string, fn: (w: Workout) => void) => db.transaction('rw', db.workouts, async () => {
  const w = await db.workouts.get(id); if (!w) return
  fn(w); await db.workouts.put(w)
})
export async function resetAll() { await db.transaction('rw', db.tables, async () => { for (const t of db.tables) await t.clear() }); await seed() }
