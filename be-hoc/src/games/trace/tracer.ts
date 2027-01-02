export interface Pt { x: number; y: number }
export type Move = 'on' | 'off' | 'done'

// Đơn vị theo khung chữ 100 x 120; các điểm của nét cách nhau khoảng 1 đơn vị.
const TOLERANCE = 18 // ngón tay lệch khỏi nét bao nhiêu vẫn được tính
const GRAB = 24      // chạm cách chỗ đang dở bao nhiêu thì bắt được
const OFF = 28       // lệch hơn mức này mới nhắc bé
const LOOKAHEAD = 14 // không cho nhảy cóc sang đoạn khác của nét
const END_SLACK = 7  // gần tới cuối là coi như xong

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

/** Theo dõi bé đã tô tới đâu trên một nét. Chỉ tiến, không bao giờ lùi. */
export class Tracer {
  index = 0
  private last?: Pt

  constructor(readonly points: Pt[]) {}

  get head(): Pt { return this.points[this.index] }
  get done(): boolean { return this.index >= this.points.length - 1 }

  grab(p: Pt): boolean {
    if (this.done || dist(p, this.head) > GRAB) return false
    this.last = p
    return true
  }

  move(p: Pt): Move {
    const from = this.last ?? p
    // Kéo nhanh thì các điểm chạm cách xa nhau, nên phải đi từng bước ngắn giữa chúng.
    const steps = Math.max(1, Math.ceil(dist(from, p) / 4))
    for (let i = 1; i <= steps && !this.done; i++) {
      this.step({ x: from.x + ((p.x - from.x) * i) / steps, y: from.y + ((p.y - from.y) * i) / steps })
    }
    this.last = p
    if (this.done) return 'done'
    return dist(p, this.head) > OFF ? 'off' : 'on'
  }

  private step(p: Pt): void {
    const last = this.points.length - 1
    let best = this.index
    let bestDist = Infinity
    for (let i = this.index; i <= Math.min(last, this.index + LOOKAHEAD); i++) {
      const d = dist(p, this.points[i])
      if (d < bestDist) { bestDist = d; best = i }
    }
    if (bestDist > TOLERANCE) return
    this.index = best >= last - END_SLACK ? last : best
  }
}
