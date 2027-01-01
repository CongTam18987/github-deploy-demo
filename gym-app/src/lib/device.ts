import { useEffect, useState } from 'react'
let ctx: AudioContext | null = null, nodes: OscillatorNode[] = []
/** Trình duyệt chỉ cho phát âm thanh sau một lần chạm, nên gọi hàm này trong mỗi lần xác nhận hiệp. */
export function unlockAudio() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume() } catch { ctx = null } }
export function cancelBeep() { nodes.forEach(n => { try { n.stop() } catch { /* đã dừng */ } }); nodes = [] }
export function scheduleBeep(inMs: number) {
  cancelBeep(); if (!ctx) return
  const t0 = ctx.currentTime + Math.max(0, inMs / 1000)
  for (const [i, f] of [660, 660, 990].entries()) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * 0.22
    o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 2 ? 0.5 : 0.18))
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.6); nodes.push(o)
  }
}
export const vibrate = (p: number | number[]) => { try { navigator.vibrate?.(p) } catch { /* thiết bị không hỗ trợ */ } }
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null, dead = false
    const get = async () => { if (document.visibilityState !== 'visible') return; try { const l = await navigator.wakeLock.request('screen'); if (dead) void l.release(); else lock = l } catch { /* pin yếu hoặc bị từ chối */ } }
    void get(); document.addEventListener('visibilitychange', get)
    return () => { dead = true; document.removeEventListener('visibilitychange', get); void lock?.release() }
  }, [on])
}
export function useNow(ms: number, on = true) {
  const [n, set] = useState(Date.now())
  useEffect(() => { if (!on) return; set(Date.now()); const h = setInterval(() => set(Date.now()), ms); return () => clearInterval(h) }, [ms, on])
  return n
}
/** Chỉ báo khi app đang ở nền. Nếu máy đóng băng trang lúc khóa màn hình thì thông báo có thể đến muộn. */
export function notifyRest() {
  if (document.visibilityState === 'visible' || !('Notification' in window) || Notification.permission !== 'granted') return
  void navigator.serviceWorker?.getRegistration().then(r => r?.showNotification('Hết giờ nghỉ', { body: 'Vào hiệp tiếp theo thôi.', tag: 'so-tap-nghi', icon: './icon-192.png' })).catch(() => {})
}
