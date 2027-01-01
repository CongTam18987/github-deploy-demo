import type { NavigateFunction } from 'react-router-dom'
import type { Workout } from '../types'
import { db } from './db'
import { toast } from '../components/ui'
import { unlockAudio } from './device'
/** Chỉ có một buổi tập đang mở tại một thời điểm. */
export async function startWorkout(w: Workout, nav: NavigateFunction) {
  unlockAudio()
  const opened = await db.transaction('rw', db.workouts, async () => { if (await db.workouts.where('status').equals('active').count()) return false; await db.workouts.put(w); return true })
  if (!opened) toast('Bạn đang có một buổi tập chưa kết thúc.')
  nav('/tap')
}
export const toggleFav = async (id: string) => { if (await db.favorites.get(id)) await db.favorites.delete(id); else await db.favorites.put({ exerciseId: id }) }
