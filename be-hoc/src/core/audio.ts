import files from 'virtual:audio-files'
import voice from '../content/voice.json'
import type { Letter } from './content'

type Lang = 'vi' | 'en'
/** id trùng tên file mp3: public/audio/<lang>/<id>.mp3. Chưa có file thì máy đọc `text`. */
export interface Line { id: string; lang: Lang; text: string }
export type Sfx = 'tap' | 'stroke' | 'nudge' | 'star' | 'win'

export const line = (id: keyof typeof voice): Line => ({ id, lang: 'vi', text: voice[id] })
export const soundLine = (l: Letter): Line => ({ id: `letter-${l.id}`, lang: l.lang, text: l.sound })
export const wordLine = (l: Letter): Line => ({ id: `word-${l.picture}`, lang: l.lang, text: l.word })

const available = new Set(files)
const buffers = new Map<string, AudioBuffer>()
let ctx: AudioContext | undefined
let unlocked = false
let turn = 0
let stopCurrent: (() => void) | undefined

export const isUnlocked = (): boolean => unlocked

/** Gọi trong mỗi lần chạm: iOS khóa âm thanh lúc đầu và khóa lại sau cuộc gọi hoặc khi khóa máy. */
export function unlock(): void {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (session && session.type !== 'playback') session.type = 'playback' // vẫn nghe khi gạt nút im lặng
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  unlocked = true
}

async function buffer(key: string): Promise<AudioBuffer | undefined> {
  if (!ctx) return undefined
  const hit = buffers.get(key)
  if (hit) return hit
  try {
    const data = await (await fetch(`./audio/${key}.mp3`)).arrayBuffer()
    const decoded = await ctx.decodeAudioData(data)
    buffers.set(key, decoded)
    return decoded
  } catch {
    return undefined
  }
}

function playBuffer(buf: AudioBuffer): { node: AudioBufferSourceNode; ended: Promise<void> } {
  const node = ctx!.createBufferSource()
  node.buffer = buf
  node.connect(ctx!.destination)
  const ended = new Promise<void>((done) => { node.onended = () => done() })
  node.start()
  return { node, ended }
}

function machineVoice(l: Line): Promise<void> {
  const synth = window.speechSynthesis
  if (!synth) return Promise.resolve()
  const voices = synth.getVoices()
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(l.lang))
  if (voices.length && !match) return Promise.resolve() // giọng nước khác đọc tiếng Việt sẽ sai
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(l.text)
    u.lang = l.lang === 'vi' ? 'vi-VN' : 'en-US'
    if (match) u.voice = match
    u.rate = 0.85
    u.pitch = 1.15
    const finish = () => { clearTimeout(limit); done() }
    // iOS đôi khi không báo đọc xong
    const limit = setTimeout(finish, 2500 + l.text.length * 130)
    u.onend = finish
    u.onerror = finish
    stopCurrent = () => { synth.cancel(); finish() }
    synth.speak(u)
  })
}

export function hush(): void {
  turn++
  stopCurrent?.()
  stopCurrent = undefined
}

/** Đọc lần lượt; câu mới luôn cắt câu cũ. */
export async function say(...lines: Line[]): Promise<void> {
  hush()
  const mine = turn
  if (!unlocked) return
  for (const l of lines) {
    const key = `${l.lang}/${l.id}`
    // Không await khi chưa có mp3: lần đọc đầu phải nằm ngay trong cú chạm của bé.
    const buf = available.has(key) ? await buffer(key) : undefined
    if (mine !== turn) return
    if (buf) {
      const { node, ended } = playBuffer(buf)
      stopCurrent = () => node.stop()
      await ended
    } else {
      await machineVoice(l)
    }
    if (mine !== turn) return
    stopCurrent = undefined
  }
}

// Âm tạm do máy tạo: [tần số, bắt đầu, độ dài]
const tones: Record<Sfx, [number, number, number][]> = {
  tap: [[660, 0, 0.09]],
  stroke: [[523, 0, 0.12], [784, 0.09, 0.18]],
  nudge: [[294, 0, 0.14], [262, 0.1, 0.16]],
  star: [[659, 0, 0.14], [784, 0.1, 0.14], [1047, 0.2, 0.3]],
  win: [[523, 0, 0.16], [659, 0.13, 0.16], [784, 0.26, 0.16], [1047, 0.39, 0.5], [1319, 0.39, 0.5]],
}

export function sfx(name: Sfx): void {
  if (!ctx || !unlocked) return
  if (available.has(`sfx/${name}`)) {
    void buffer(`sfx/${name}`).then((b) => { if (b) playBuffer(b) })
    return
  }
  const t0 = ctx.currentTime + 0.01
  for (const [freq, at, len] of tones[name]) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t0 + at)
    gain.gain.exponentialRampToValueAtTime(0.16, t0 + at + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0 + at)
    osc.stop(t0 + at + len + 0.02)
  }
}
