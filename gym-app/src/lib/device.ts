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

/** Chuông võ đài: n tiếng. Kêu ngay, không đụng tới âm báo giờ nghỉ đã hẹn. */
export function bell(n: number) { for (let i = 0; i < n; i++) for (const [f, v] of [[880, 0.3], [1320, 0.16], [2217, 0.08]]) tone(f, i * 0.32, 0.9, v) }
/** Hai tiếng gõ báo sắp hết hiệp */
export const clack = () => { for (let i = 0; i < 2; i++) tone(1900, i * 0.16, 0.07, 0.3, 'square') }
function tone(f: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') {
  if (!ctx) return
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len)
}
const viVoice = () => ('speechSynthesis' in window ? speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('vi')) : undefined)
/** Máy có giọng đọc tiếng Việt không; danh sách giọng thường tải xong sau khi mở trang. */
export function useViVoice() {
  const [ok, set] = useState(() => !!viVoice())
  useEffect(() => { if (!('speechSynthesis' in window)) return; const f = () => set(!!viVoice()); f(); speechSynthesis.addEventListener('voiceschanged', f); return () => speechSynthesis.removeEventListener('voiceschanged', f) }, [])
  return ok
}
/** Không có giọng tiếng Việt thì im lặng, vì giọng khác đọc sẽ sai. Gọi với chuỗi rỗng trong lần chạm đầu để iPhone cho phép đọc. */
export function speak(text: string) {
  const voice = viVoice(); if (!voice) return
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = 1.15; speechSynthesis.speak(u)
}
export const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel() }
