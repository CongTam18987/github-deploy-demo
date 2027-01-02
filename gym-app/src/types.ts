export type Muscle =
  | 'chest_upper' | 'chest_mid' | 'chest_lower' | 'lats' | 'mid_back' | 'traps' | 'lower_back'
  | 'delt_front' | 'delt_side' | 'delt_rear' | 'rotator_cuff' | 'neck'
  | 'biceps' | 'triceps' | 'forearms' | 'quads' | 'hamstrings' | 'glutes' | 'adductors' | 'abductors' | 'calves'
  | 'abs' | 'obliques' | 'hip_flexors' | 'full_body'
export type Group =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'forearms' | 'quads' | 'hamstrings' | 'glutes'
  | 'adductors' | 'calves' | 'core' | 'cardio' | 'mobility' | 'stretch' | 'calisthenics' | 'olympic' | 'rotator_neck' | 'carry' | 'boxing'
export type Difficulty = 1 | 2 | 3
export type ExType = 'compound' | 'isolation' | 'mobility' | 'stretch' | 'cardio' | 'boxing'
export type Pattern = 'push' | 'pull' | 'squat' | 'hinge' | 'core' | 'carry' | 'cardio' | 'mobility'
/** weight_reps: kg × lần · reps: chỉ số lần · time: giây · distance: mét (kèm giây hoặc kg nếu có) */
export type LogType = 'weight_reps' | 'reps' | 'time' | 'distance'
export type Skill = 'stance' | 'punch' | 'defense' | 'counter' | 'drill'
/** orthodox: thuận phải, chân trái lên trước · southpaw: thuận trái, chân phải lên trước */
export type Stance = 'orthodox' | 'southpaw'
export interface Combo { id: string; name: string; level: Difficulty; seq: string[]; why: string; tip: string }
export type Goal = 'strength' | 'muscle' | 'fatloss' | 'health'

export interface Prescription { sets: string; reps: string; time: string; rest: string }
export interface Exercise {
  id: string; name: string; nameEn: string; group: Group
  primary: Muscle[]; secondary: Muscle[]; equipment: string[]
  difficulty: Difficulty; type: ExType; pattern: Pattern; log: LogType; unilateral: boolean
  steps: string[]; breathing: string; mistakes: { error: string; fix: string }[]; safety: string
  bail: string | null
  prescription: Record<Goal, Prescription>
  alternatives: string[]; easier: string | null; harder: string | null
  illustration: 'pose' | 'muscle'
  /** hệ số khối lượng: 2 quả tạ ×2, tập từng bên ×2 */
  volumeFactor: number
  assisted: boolean; needsCoach: boolean; loadedCarry: boolean
  custom?: boolean
  /** chỉ có ở bài boxing */
  skill?: Skill
}

export type SetType = 'warmup' | 'normal' | 'drop' | 'failure'
export interface WSet { id: string; type: SetType; kg: number | null; reps: number | null; sec: number | null; meters: number | null; rpe: number | null; done: boolean; doneAt?: number }
export interface WEntry {
  id: string; exerciseId: string; section: 'warmup' | 'main' | 'cooldown'
  supersetId: string | null; repMin: number; repMax: number; restSec: number
  itemId?: string; replacedFrom?: string; sets: WSet[]; note: string
}
export interface Workout {
  id: string; name: string; startedAt: number; finishedAt: number | null; status: 'active' | 'done'
  programId: string | null; dayId: string | null; gymId: string | null; deload: boolean
  entries: WEntry[]; restEndsAt: number | null; restTotal: number; note: string; source?: string
}
export interface ProgramItem { id: string; exerciseId: string; sets: number; repMin: number; repMax: number; restSec: number; supersetId: string | null }
export interface ProgramDay { id: string; name: string; items: ProgramItem[] }
export interface ProgramPhase { from: number; to: number; title: string; sets: number; note: string }
export interface Program { id: string; name: string; desc: string; level: string; weeks: number | null; phases: ProgramPhase[]; days: ProgramDay[]; builtin: boolean; cover?: string; createdAt: number }
export interface Gym { id: string; name: string; equipment: string[]; barKg: number; plates: number[]; dumbbells: number[]; kettlebells: number[]; stackStep: number }
export interface ExNote { exerciseId: string; text: string; seat: string; machine: string; updatedAt: number }
export interface BodyLog { id: string; date: number; weight: number | null; waist: number | null; chest: number | null; hip: number | null; arm: number | null; thigh: number | null }
export interface RecoveryOverride { group: string; percent: number; at: number }
export interface Settings {
  id: 'app'; onboarded: boolean; goal: Goal; level: Difficulty; daysPerWeek: number
  unit: 'kg' | 'lb'; theme: 'system' | 'light' | 'dark'; activeGymId: string; activeProgramId: string | null
  sound: boolean; vibrate: boolean; wakeLock: boolean; autoWarmup: boolean
  /** Lần xuất JSON gần nhất, nhắc sao lưu, thông báo hết giờ nghỉ khi app chạy nền */
  lastExportAt: number | null; backupRemind: boolean; backupSnoozeUntil: number | null; restNotify: boolean
  /** Boxing: thế đứng, cách gọi combo, mức combo tối đa, số giây giữa hai lần gọi, hiệp lần trước */
  stance: Stance; boxCall: 'off' | 'show' | 'voice'; boxLevel: Difficulty; boxGap: number; boxRound: { rounds: number; work: number; rest: number; ex: string }
  deloadUntil: number | null; deloadSnoozeUntil: number | null; lastDeloadAt: number | null
}
export interface EquipmentInfo { id: string; name: string; nameEn: string; category: 'free' | 'machine' | 'rack' | 'cardio' | 'accessory' | 'none'; purpose: string; setup: string[]; mistakes: string[] }
