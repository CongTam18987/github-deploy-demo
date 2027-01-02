/** Tiến độ chỉ lưu trên máy. */
interface Progress { done: Record<string, number>; stickers: string[] }
const KEY = 'be-ham-hoc.v1'

function load(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Progress> | null
    return {
      done: raw && typeof raw.done === 'object' && raw.done ? raw.done : {},
      stickers: raw && Array.isArray(raw.stickers) ? raw.stickers : [],
    }
  } catch {
    return { done: {}, stickers: [] }
  }
}

const data = load()

export const isDone = (id: string): boolean => (data.done[id] ?? 0) > 0

export function complete(id: string, sticker: string): void {
  data.done[id] = (data.done[id] ?? 0) + 1
  if (!data.stickers.includes(sticker)) data.stickers.push(sticker)
  try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* bộ nhớ bị chặn: vẫn chơi được */ }
}
