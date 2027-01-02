import type { NavigateFunction } from 'react-router-dom'
import type { Exercise, Workout } from '../types'
import { db, mutateWorkout } from './db'
import { toast } from '../components/ui'
import { speak, unlockAudio } from './device'
import { buildEntry, newWorkout, type Ctx } from './logic'
/** Chỉ có một buổi tập đang mở tại một thời điểm. */
export async function startWorkout(w: Workout, nav: NavigateFunction) {
  unlockAudio()
  const opened = await db.transaction('rw', db.workouts, async () => { if (await db.workouts.where('status').equals('active').count()) return false; await db.workouts.put(w); return true })
  if (!opened) toast('Bạn đang có một buổi tập chưa kết thúc.')
  nav('/tap')
}
/** Mở đồng hồ cho một bài boxing: thêm vào buổi đang tập, hoặc mở buổi mới chỉ có bài này. */
export async function startRounds(ex: Exercise, r: { rounds: number; work: number; rest: number }, c: Ctx, nav: NavigateFunction) {
  unlockAudio()
  const e = buildEntry(ex, { sets: r.rounds, repMin: r.work, repMax: r.work, restSec: r.rest }, c)
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.where('status').equals('active').first()
    if (w) await db.workouts.put({ ...w, restEndsAt: null, entries: [...w.entries, e] })
    else await db.workouts.put(newWorkout(`Boxing: ${ex.name.replace(/ \(.*\)/, '')}`, [e], { ...c, settings: { ...c.settings, autoWarmup: false } }))
  })
  openTimer(e.id, nav)
}
/** Đồng hồ tự chạy khi mở bằng nút bấm; tải lại trang thì chờ bấm Bắt đầu. */
export const armed: { id: string | null } = { id: null }
export function openTimer(entryId: string, nav: NavigateFunction) { unlockAudio(); speak(''); armed.id = entryId; nav(`/dong-ho/${entryId}`) }
/** Đóng buổi tập: chỉ giữ hiệp đã xong */
export async function finishWorkout(id: string, nav: NavigateFunction) {
  await mutateWorkout(id, x => { x.entries.forEach(t => { t.sets = t.sets.filter(y => y.done) }); x.entries = x.entries.filter(t => t.sets.length); x.status = 'done'; x.finishedAt = Date.now(); x.restEndsAt = null })
  nav(`/buoi/${id}?xong=1`, { replace: true })
}
export const toggleFav = async (id: string) => { if (await db.favorites.get(id)) await db.favorites.delete(id); else await db.favorites.put({ exerciseId: id }) }
