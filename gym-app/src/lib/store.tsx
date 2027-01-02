import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Gym, Program, RecoveryOverride, Settings, Workout } from '../types'
import { db, DEFAULT_SETTINGS, GYM_PRESETS } from './db'
import { setCustom, setStance } from './data'
import { computePRs, type Ctx } from './logic'

interface Store { settings: Settings; gyms: Gym[]; gym: Gym; programs: Program[]; history: Workout[]; active: Workout | null; favs: Set<string>; customCount: number; overrides: RecoveryOverride[]; prs: ReturnType<typeof computePRs>; ctx: Ctx }
const C = createContext<Store | null>(null)
export const useStore = () => useContext(C)!
export function StoreProvider({ children, loading }: { children: ReactNode; loading: ReactNode }) {
  const settings = useLiveQuery(() => db.settings.get('app')), gyms = useLiveQuery(() => db.gyms.toArray()), programs = useLiveQuery(() => db.programs.toArray())
  const history = useLiveQuery(() => db.workouts.where('status').equals('done').toArray()), overrides = useLiveQuery(() => db.recovery.toArray())
  const active = useLiveQuery(async () => (await db.workouts.where('status').equals('active').first()) ?? null)
  const favs = useLiveQuery(async () => new Set((await db.favorites.toArray()).map(f => f.exerciseId)))
  const custom = useLiveQuery(async () => { const c = await db.customExercises.toArray(); setCustom(c); return c })
  const prs = useMemo(() => computePRs(history && custom ? history : []), [history, custom])
  const v = useMemo<Store | null>(() => {
    if (!settings || !gyms || !programs || !history || active === undefined || !favs || !custom || !overrides) return null
    const s = { ...DEFAULT_SETTINGS, ...settings }; setStance(s.stance)
    const gym = gyms.find(g => g.id === s.activeGymId) ?? gyms[0] ?? { id: 'tmp', name: 'Phòng gym', ...GYM_PRESETS[0].gym }
    return { settings: s, gyms, gym, programs: programs.sort((a, b) => Number(a.builtin) - Number(b.builtin) || b.createdAt - a.createdAt), history, active, favs, customCount: custom.length, overrides, prs, ctx: { gym, settings: s, history } }
  }, [settings, gyms, programs, history, active, favs, custom, overrides, prs])
  return v ? <C.Provider value={v}>{children}</C.Provider> : <>{loading}</>
}
