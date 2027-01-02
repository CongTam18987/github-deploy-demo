import type { Combo, EquipmentInfo, Exercise, Gym, Program, Stance } from '../types'
import equipmentJson from '../data/equipment.json'
import programsJson from '../data/programs.json'
import combosJson from '../data/combos.json'

const files = import.meta.glob<Exercise[]>('../data/exercises/*.json', { eager: true, import: 'default' })
const ORDER = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'adductors', 'calves', 'core', 'calisthenics', 'boxing', 'cardio', 'carry', 'olympic', 'rotator_neck', 'mobility', 'stretch']
/** Nội dung boxing viết theo tay trước, tay sau; `{lead}` và `{rear}` đổi thành trái hoặc phải theo thế đứng. */
export const sideText = (s: string, st: Stance) => s.replace(/\{(lead|rear)\}/g, (_, k) => ((k === 'lead') === (st === 'orthodox') ? 'trái' : 'phải'))
const RAW: Exercise[] = ORDER.flatMap(g => files[`../data/exercises/${g}.json`])
const sided = <T,>(x: T, st: Stance): T => JSON.parse(sideText(JSON.stringify(x), st))
const withStance = (st: Stance) => RAW.map(e => (e.group === 'boxing' ? sided(e, st) : e))
export let BUILTIN: Exercise[] = withStance('orthodox')
export let COMBOS: Combo[] = sided(combosJson as Combo[], 'orthodox')
export const EQUIPMENT = equipmentJson as EquipmentInfo[]
export const PROGRAMS = programsJson as Program[]
export const EQ = new Map(EQUIPMENT.map(e => [e.id, e]))

let stance: Stance = 'orthodox'
let builtinMap = new Map(BUILTIN.map(e => [e.id, e]))
let custom: Exercise[] = []
let map = builtinMap
/** Đồng bộ bài tự tạo từ IndexedDB vào bộ nhớ để tra cứu nhanh */
export function setCustom(list: Exercise[]) { custom = list; map = new Map([...builtinMap, ...list.map(e => [e.id, e] as const)]) }
/** Đổi chữ trái/phải và hướng hình của mọi bài boxing */
export function setStance(st: Stance) {
  if (st === stance) return
  stance = st; BUILTIN = withStance(st); COMBOS = sided(combosJson as Combo[], st); builtinMap = new Map(BUILTIN.map(e => [e.id, e])); setCustom(custom)
}
/** Hình boxing vẽ cho người thuận phải, người thuận trái thì lật gương */
export const isMirrored = (poseId: string) => stance === 'southpaw' && poseId.startsWith('boxing-')
export const allExercises = () => [...custom, ...BUILTIN]
export const isBuiltin = (id: string) => builtinMap.has(id)
const MISSING = (id: string): Exercise => ({ ...BUILTIN[0], id, name: 'Bài đã xóa', nameEn: 'Deleted exercise', group: 'core', primary: ['full_body'], secondary: [], equipment: ['none'], alternatives: [], easier: null, harder: null, illustration: 'muscle', steps: [], mistakes: [], bail: null, safety: '', breathing: '', volumeFactor: 1, assisted: false, needsCoach: false, unilateral: false, custom: true })
export const getEx = (id: string): Exercise => map.get(id) ?? MISSING(id)
export const hasEx = (id: string) => map.has(id)

/** Ghế dốc lên đa phần hạ phẳng được nên tính là có ghế phẳng. */
export function gymHas(gym: Gym | undefined, eq: string) {
  if (!gym || eq === 'none') return true
  return gym.equipment.includes(eq) || (eq === 'bench_flat' && gym.equipment.includes('bench_incline'))
}
export const available = (ex: Exercise, gym?: Gym) => ex.equipment.every(q => gymHas(gym, q))

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim()
const hay = new WeakMap<Exercise, string>()
export function searchText(e: Exercise) {
  let h = hay.get(e)
  if (!h) { h = norm(`${e.name} ${e.nameEn} ${e.equipment.map(q => EQ.get(q)?.name).join(' ')}`); hay.set(e, h) }
  return h
}
export function search(list: Exercise[], q: string) {
  const words = norm(q).split(' ').filter(Boolean)
  if (!words.length) return list
  const nq = words.join(' ')
  const score = (e: Exercise) => { const r = MAIN.indexOf(e.id), m = match(e); return m < 3 && r >= 0 ? (m === 0 ? -1 : r / 100) : m + (COMMON.has(e.id) ? 1 : 1.5) }
  const match = (e: Exercise) => { const n = norm(e.name), en = norm(e.nameEn); return n === nq || en === nq ? 0 : n.startsWith(nq) || en.startsWith(nq) ? 1 : n.includes(nq) || en.includes(nq) ? 2 : 3 }
  return list.filter(e => { const h = searchText(e); return words.every(w => h.includes(w)) }).sort((a, b) => score(a) - score(b))
}

/** Bài gốc của từng kiểu động tác: gõ "squat" thì gánh tạ đòn sau phải đứng đầu, không phải một biến thể. */
const MAIN = ['back-squat', 'deadlift', 'bench-press', 'overhead-press', 'pull-up', 'lat-pulldown', 'barbell-row', 'push-up', 'hip-thrust', 'leg-press', 'walking-lunge', 'barbell-curl', 'lateral-raise', 'parallel-bar-dip', 'plank', 'front-squat', 'romanian-deadlift', 'incline-bench-press', 'goblet-squat', 'bulgarian-split-squat', 'sumo-deadlift', 'dumbbell-bench-press']
/** Bài phổ biến, được ưu tiên khi tạo buổi tập nhanh */
export const COMMON = new Set('bench-press dumbbell-bench-press incline-bench-press incline-dumbbell-press machine-chest-press cable-crossover push-up knee-push-up incline-push-up parallel-bar-dip bench-dip lat-pulldown pull-up barbell-row seated-cable-row dumbbell-row dumbbell-bent-over-row deadlift romanian-deadlift back-extension overhead-press dumbbell-shoulder-press lateral-raise front-raise face-pull barbell-curl dumbbell-curl hammer-curl triceps-pushdown overhead-dumbbell-extension skull-crusher back-squat front-squat goblet-squat bodyweight-squat leg-press leg-extension lying-leg-curl bulgarian-split-squat reverse-lunge walking-lunge step-up hip-thrust glute-bridge standing-calf-raise plank crunch hanging-knee-raise lying-leg-raise mountain-climber kettlebell-swing farmers-walk jumping-jack bird-dog dead-bug'.split(' '))
/** Số loại dụng cụ thật, không tính mục "Không dụng cụ" */
export const EQ_COUNT = EQUIPMENT.filter(e => e.id !== 'none').length
