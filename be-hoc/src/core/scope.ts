/** Gom hẹn giờ và sự kiện của một màn hình, để rời màn là dọn sạch. */
export class Scope {
  private cleanups = new Set<() => void>()

  after(ms: number, fn: () => void): () => void {
    const cancel = () => { clearTimeout(id); this.cleanups.delete(cancel) }
    const id = setTimeout(() => { this.cleanups.delete(cancel); fn() }, ms)
    this.cleanups.add(cancel)
    return cancel
  }

  /** Gọi fn mỗi khung hình; fn trả về false thì dừng. */
  frames(fn: (dt: number) => boolean): () => void {
    let id = 0
    let last = performance.now()
    const cancel = () => { cancelAnimationFrame(id); this.cleanups.delete(cancel) }
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      id = requestAnimationFrame(tick)
      if (!fn(dt)) cancel()
    }
    id = requestAnimationFrame(tick)
    this.cleanups.add(cancel)
    return cancel
  }

  on<K extends keyof HTMLElementEventMap>(el: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void): void {
    el.addEventListener(type, fn as EventListener)
    this.cleanups.add(() => el.removeEventListener(type, fn as EventListener))
  }

  dispose(): void {
    for (const fn of [...this.cleanups]) fn()
    this.cleanups.clear()
  }
}
