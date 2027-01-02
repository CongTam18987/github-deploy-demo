const COLORS = ['#FF6B4A', '#FFC93C', '#3DB85A', '#2FA8E0', '#9B7BEA', '#FF7BAC']
interface Bit { x: number; y: number; vx: number; vy: number; r: number; vr: number; size: number; color: string }

let canvas: HTMLCanvasElement | undefined
let bits: Bit[] = []
let running = false

export function confetti(amount: number): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.className = 'confetti'
    document.body.append(canvas)
  }
  const w = innerWidth
  const h = innerHeight
  for (let i = 0; i < amount; i++) {
    const left = i % 2 === 0
    bits.push({
      x: left ? 0 : w, y: h * 0.65,
      vx: (left ? 1 : -1) * (0.15 + Math.random() * 0.75) * w, vy: -(0.7 + Math.random() * 0.8) * h,
      r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, size: 9 + Math.random() * 9,
      color: COLORS[i % COLORS.length],
    })
  }
  if (!running) { running = true; requestAnimationFrame((t) => draw(t, t)) }
}

function draw(now: number, last: number): void {
  const c = canvas!
  const g = c.getContext('2d')!
  const scale = Math.min(2, devicePixelRatio)
  const w = Math.round(innerWidth * scale)
  const h = Math.round(innerHeight * scale)
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
  const dt = Math.min(0.05, (now - last) / 1000)
  g.setTransform(scale, 0, 0, scale, 0, 0)
  g.clearRect(0, 0, innerWidth, innerHeight)
  for (const b of bits) {
    b.vy += innerHeight * 1.5 * dt
    b.vx *= 1 - 0.9 * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.r += b.vr * dt
    g.save()
    g.translate(b.x, b.y)
    g.rotate(b.r)
    g.fillStyle = b.color
    g.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66)
    g.restore()
  }
  bits = bits.filter((b) => b.y < innerHeight + 30)
  if (bits.length) requestAnimationFrame((t) => draw(t, now))
  else { running = false; g.clearRect(0, 0, innerWidth, innerHeight) }
}
