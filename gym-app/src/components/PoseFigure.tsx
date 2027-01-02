import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, RefreshCw } from 'lucide-react'
import poses from '../data/poses.json'
import type { Exercise, Muscle } from '../types'
import moves from '../data/box-moves.json'
import { isMirrored } from '../lib/data'
import { BodyMap } from './BodyMap'

// Hình động tác tự vẽ: mỗi tư thế là vị trí hông, tay, chân; khuỷu và gối được tính bằng hình học hai đoạn xương.
type Pt = [number, number]
type Prop = (string | number)[]
interface Pose { v: string; hip: Pt | number; t?: number; h: Pt; f: Pt; h2?: Pt; f2?: Pt; el?: Pt; el2?: Pt; kn?: Pt; kn2?: Pt; eb?: number; kb?: number; heel?: number; bow?: number; shr?: number; tor?: number; hd?: Pt; rot?: number; top?: number; lin?: number; cyc?: number[]; hcyc?: number[]; props: Prop[] }
const ARM = 25, LEG = 35, TORSO = 44
function joint(a: Pt, b: Pt, len: number, bend: number): { mid: Pt; end: Pt } {
  let dx = b[0] - a[0], dy = b[1] - a[1]; const d0 = Math.hypot(dx, dy) || 1, d = Math.min(d0, len * 2 - 0.1)
  dx /= d0; dy /= d0
  const h = Math.sqrt(Math.max(0, len * len - (d / 2) ** 2))
  return { mid: [a[0] + dx * d / 2 - dy * h * bend, a[1] + dy * d / 2 + dx * h * bend], end: [a[0] + dx * d, a[1] + dy * d] }
}
const pl = (...p: Pt[]) => p.map(x => x.map(n => n.toFixed(1)).join(',')).join(' ')
const ARMS: Muscle[] = ['biceps', 'triceps']
function Limb({ pts, w, c }: { pts: Pt[]; w: number; c: string }) { return <polyline points={pl(...pts)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" /> }
const Plate = ({ x, y }: { x: number; y: number }) => <g><circle cx={x} cy={y} r="13" fill="var(--accent)" stroke="var(--fig)" strokeWidth="2" /><circle cx={x} cy={y} r="3.5" fill="var(--fig)" /></g>
function Gear({ p, hand, hand2, front }: { p: Prop; hand: Pt; hand2: Pt; front?: boolean }) {
  const [k, ...a] = p as [string, ...number[]], g = 'var(--gear)', x = a[0] ?? hand[0], y = a[1] ?? hand[1]
  const line = (x1: number, y1: number, x2: number, y2: number, w = 4) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={g} strokeWidth={w} strokeLinecap="round" />
  const dumb = (px: number, py: number, rot = 0) => <g fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5" transform={`translate(${px} ${py}) rotate(${rot})`}><rect x="-12" y="-5.5" width="8" height="11" rx="2" /><rect x="4" y="-5.5" width="8" height="11" rx="2" /><rect x="-4" y="-2" width="8" height="4" /></g>
  const end: Pt = [hand[0] + a[0], hand[1] + a[1]]
  switch (k) {
    case 'ln': return line(a[0], a[1], a[2], a[3], a[4] ?? 4)
    case 'band': return <g>{line(hand[0], hand[1], a[0], a[1], 2.5)}<circle cx={a[0]} cy={a[1]} r="3.5" fill={g} /></g>
    case 'lever': return line(hand[0], hand[1], a[0], a[1], 5)
    case 'ball': return <circle cx={a[0]} cy={a[1]} r={a[2]} fill="var(--surface2)" stroke={g} strokeWidth="2.5" />
    case 'wheel': return <g><circle cx={hand[0]} cy={hand[1]} r="10" fill="none" stroke="var(--accent)" strokeWidth="5" /><circle cx={hand[0]} cy={hand[1]} r="3" fill={g} /></g>
    case 'barw': return <g>{<line x1={hand[0]} y1={hand[1]} x2={end[0]} y2={end[1]} stroke="var(--fig)" strokeWidth="6" strokeLinecap="round" />}<Plate x={end[0]} y={end[1]} /></g>
    case 'dbw': return <g><line x1={hand[0]} y1={hand[1]} x2={end[0]} y2={end[1]} stroke="var(--fig)" strokeWidth="6" strokeLinecap="round" />{dumb(end[0], end[1])}</g>
    case 'cablew': { const e: Pt = [hand[0] + a[2], hand[1] + a[3]]; return <g>{line(a[0] + 5, 20, a[0] + 5, 148, 6)}{line(e[0], e[1], a[0], a[1], 1.8)}<line x1={hand[0]} y1={hand[1]} x2={e[0]} y2={e[1]} stroke="var(--fig)" strokeWidth="6" strokeLinecap="round" /><circle cx={e[0]} cy={e[1]} r="4" fill={g} /></g> }
    case 'hand': return <line x1={hand[0]} y1={hand[1]} x2={end[0]} y2={end[1]} stroke="var(--fig)" strokeWidth="6" strokeLinecap="round" />
    case 'dbr': return dumb(hand[0] + 4, hand[1], a[0])
    case 'dbat': return dumb(a[0], a[1])
    case 'db2': return dumb(hand2[0], hand2[1])
    case 'dot': return <circle cx={hand[0]} cy={hand[1]} r="4.5" fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5" />
    case 'leverF': return <g>{line(hand[0], hand[1], 100 + a[0], a[1], 4)}{line(200 - hand[0], hand[1], 100 - a[0], a[1], 4)}</g>
    case 'leverK': return <g>{[-1, 1].map(s => <g key={s}>{line(100 + s * (a[0] + 7), a[1] - 9, 100 + s * (a[0] + 7), a[1] + 12, 6)}</g>)}</g>
    case 'bandsF': return <g>{line(hand[0], hand[1], 100 + a[0], a[1], 2)}{line(200 - hand[0], hand[1], 100 - a[0], a[1], 2)}</g>
    case 'bandH': return <line x1={hand[0]} y1={hand[1]} x2={hand2[0]} y2={hand2[1]} stroke="var(--accent)" strokeWidth="4" />
    case 'rope': return <path d={`M${hand[0]} ${hand[1]} C${hand[0] + 24} ${a[0]} ${hand2[0] - 24} ${a[0]} ${hand2[0]} ${hand2[1]}`} fill="none" stroke="var(--accent)" strokeWidth="3" />
    case 'bikeM': return <g>{line(62, 86, 84, 86, 7)}{line(73, 86, 92, 126, 5)}{line(92, 126, 136, 126, 5)}{line(136, 126, 128, 66, 5)}{line(120, 64, 132, 68, 5)}{line(60, 148, 160, 148, 5)}{line(92, 126, 78, 148, 5)}{line(138, 126, 146, 148, 5)}<circle cx="140" cy="126" r="15" fill="none" stroke={g} strokeWidth="4" /><circle cx="98" cy="126" r="13" fill="none" stroke={g} strokeWidth="2" /></g>
    case 'ellipM': return <g>{line(36, 149, 168, 149, 5)}{line(156, 148, 146, 20, 6)}<ellipse cx="92" cy="137" rx="30" ry="9" fill="none" stroke={g} strokeWidth="2" />{line(hand[0], hand[1], 150, 120, 4)}{line(hand2[0], hand2[1], 150, 120, 3)}</g>
    case 'gloves': return <g fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5"><circle cx={hand2[0]} cy={hand2[1]} r="7.5" /><circle cx={hand[0]} cy={hand[1]} r="7.5" /></g>
    case 'bag': return <g>{line(a[0], -20, a[0], 2, 2.5)}<rect x={a[0] - 14} y="2" width="28" height="102" rx="9" fill="var(--surface2)" stroke={g} strokeWidth="2.5" />{line(a[0] - 13, 18, a[0] + 13, 18, 2)}{line(a[0] - 13, 88, a[0] + 13, 88, 2)}</g>
    case 'barb':
    case 'bar': return <Plate x={x} y={y} />
    case 'db': return <g fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5"><rect x={hand[0] - 12} y={hand[1] - 5.5} width="8" height="11" rx="2" /><rect x={hand[0] + 4} y={hand[1] - 5.5} width="8" height="11" rx="2" /><rect x={hand[0] - 4} y={hand[1] - 2} width="8" height="4" /></g>
    case 'dbv': return <g fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5"><rect x={hand[0] - 5.5} y={hand[1] - 12} width="11" height="8" rx="2" /><rect x={hand[0] - 5.5} y={hand[1] + 4} width="11" height="8" rx="2" /><rect x={hand[0] - 2} y={hand[1] - 4} width="4" height="8" /></g>
    case 'kb': return <g><circle cx={hand[0] + 2} cy={hand[1] + 13} r="9" fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5" /><path d={`M${hand[0] - 4} ${hand[1] + 6} Q${hand[0] + 2} ${hand[1] - 6} ${hand[0] + 8} ${hand[1] + 6}`} fill="none" stroke="var(--fig)" strokeWidth="2.5" /></g>
    case 'bench': return <g>{line(a[0], a[2], a[1], a[2], 7)}{line(a[0] + 10, a[2], a[0] + 10, 148)}{line(a[1] - 10, a[2], a[1] - 10, 148)}</g>
    case 'incline': return <g>{line(104, a[2], 128, a[2], 7)}{line(104, a[2], 66, 82, 7)}{line(112, a[2], 112, 148)}{line(84, 98, 84, 148)}</g>
    case 'seat': return <g>{line(a[0] - 10, a[1], a[0] + 20, a[1], 7)}{line(a[0] - 12, a[1], a[0] - 18, a[1] - 52, 6)}{line(a[0] + 4, a[1], a[0] + 4, 148)}</g>
    case 'handle': return <g>{line(x, y - 9, x, y + 9, 5)}{line(x, y + 9, 150, 132, 3)}{line(150, 60, 150, 148, 6)}</g>
    case 'box': return <rect x={a[0]} y={a[1]} width={a[2]} height={a[3]} rx="3" fill="var(--surface2)" stroke={g} strokeWidth="2.5" />
    case 'rail': return <g>{line(a[0] - 26, a[1], a[0] + 26, a[1], 5)}{line(a[0] + 24, a[1], a[0] + 24, 150)}</g>
    case 'cable': return <g>{line(a[0] + 5, Math.min(a[1] - 6, 20), a[0] + 5, 148, 6)}<circle cx={a[0]} cy={a[1]} r="4" fill={g} />{line(hand[0], hand[1], a[0], a[1], 1.8)}{line(hand[0], hand[1] - 5, hand[0], hand[1] + 5, 4)}</g>
    case 'pad': return <g transform={`translate(${a[0]} ${a[1]}) rotate(${a[2]})`}><rect x="-5" y="-22" width="9" height="44" rx="4" fill={g} /></g>
    case 'roller': return <circle cx={a[0]} cy={a[1]} r="6.5" fill={g} />
    case 'sled': return <g><line x1={a[0] + 2} y1={a[1] - 20} x2={a[0] + 14} y2={a[1] + 18} stroke={g} strokeWidth="7" strokeLinecap="round" />{line(70, 148, 176, 70, 3)}<Plate x={a[0] + 22} y={a[1] - 8} /></g>
    case 'topbarS': return <g>{line(x, -18, x, y, 3)}<circle cx={x} cy={y} r="4.5" fill={g} /></g>
    case 'shoulderpad': return <g><rect x={a[0] - 14} y={a[1] - 6} width="26" height="9" rx="4" fill={g} />{line(a[0] - 14, a[1], 56, a[1], 4)}{line(56, 0, 56, 148, 5)}</g>
    case 'barB':
    case 'barF': return front ? <g>{line(100 - 62, hand[1], 162, hand[1], 3.5)}{[-1, 1].map(s => <g key={s} fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5"><rect x={100 + s * 52 - 4} y={hand[1] - 15} width="8" height="30" rx="2" /><rect x={100 + s * 60 - 2.5} y={hand[1] - 10} width="5" height="20" rx="2" /></g>)}</g> : null
    case 'dbF': return <g fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5">{[200 - hand[0], hand[0]].map(hx => <g key={hx}><rect x={hx - 12} y={hand[1] - 5.5} width="8" height="11" rx="2" /><rect x={hx + 4} y={hand[1] - 5.5} width="8" height="11" rx="2" /><rect x={hx - 4} y={hand[1] - 2} width="8" height="4" /></g>)}</g>
    case 'dbE': return <g fill="var(--accent)" stroke="var(--fig)" strokeWidth="1.5">{[hand, hand2].map((h, i) => <circle key={i} cx={h[0]} cy={h[1]} r="7" />)}</g>
    case 'cableF': return <g>{line(hand[0], hand[1], hand2[0], hand2[1], 4)}{line(100, hand[1], 100, -18, 1.8)}{line(84, -17, 116, -17, 5)}</g>
    case 'pulleys': return <g>{[-1, 1].map(s => <g key={s}>{line(100 + s * 88, -12, 100 + s * 88, 148, 6)}{line(100 + s * 84, a[0], 100 + s * (hand[0] - 100), hand[1], 1.8)}</g>)}</g>
    case 'pullbar': return <g>{line(100, -18, 100, hand[1], 2)}{line(100 - (a[1] ?? 48), hand[1] + 3, 100 + (a[1] ?? 48), hand[1] + 3, 4)}{line(76, 122, 124, 122, 7)}{line(100, 122, 100, 148)}</g>
    case 'topbar': return <g>{line(40, a[0], 160, a[0], 5)}{line(40, a[0], 40, -18, 4)}{line(160, a[0], 160, -18, 4)}</g>
    case 'stool': return <g>{line(78, a[0] + 6, 122, a[0] + 6, 7)}{line(100, a[0] + 6, 100, 148)}</g>
    default: return null
  }
}
const BEHIND = new Set(['bench', 'incline', 'seat', 'box', 'pad', 'pulleys', 'pullbar', 'topbar', 'stool', 'rail', 'topbarS', 'shoulderpad', 'sled', 'ln', 'ball', 'leverF', 'bikeM', 'ellipM', 'bandH', 'band', 'lever', 'barb', 'barB', 'bag'])

// ---------- Từ tư thế thô sang khớp thật, rồi nội suy giữa hai tư thế ----------
interface Limb3 { o: Pt; mid: Pt; end: Pt }
interface Trunk { hip: Pt; t: number; tor: number; bow: number; shr: number; hd: Pt; rot: number; heel: number | null }
interface Body { v: string; top: boolean; k: Trunk; lin: boolean; a1: Limb3; a2: Limb3 | null; l1: Limb3; l2: Limb3 | null; props: Prop[] }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const mixP = (a: Pt, b: Pt, k: number): Pt => [mix(a[0], b[0], k), mix(a[1], b[1], k)]
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** Gốc tay và gốc chân theo thân: [vai 1, vai 2, hông 1, hông 2] */
function roots(v: string, k: Trunk): [Pt, Pt, Pt, Pt] {
  const r = (k.t * Math.PI) / 180, u: Pt = [Math.sin(r), -Math.cos(r)], up = k.tor + k.shr
  const c: Pt = [k.hip[0] + u[0] * up, k.hip[1] + u[1] * up]
  if (v !== 'f') return [c, c, k.hip, k.hip]
  const q: Pt = [-u[1], u[0]], at = (b: Pt, out: number, down: number): Pt => [b[0] + q[0] * out - u[0] * down, b[1] + q[1] * out - u[1] * down]
  return [at(c, 15, 2), at(c, -15, 2), at(k.hip, 8, 0), at(k.hip, -8, 0)]
}
function resolve(p: Pose): Body {
  const front = p.v === 'f', k: Trunk = { hip: typeof p.hip === 'number' ? [100, p.hip] : p.hip, t: p.t ?? 0, tor: p.tor ?? TORSO, bow: p.bow ?? 0, shr: p.shr ?? 0, hd: p.hd ?? [0, 0], rot: p.rot ?? 0, heel: p.heel ?? null }
  const [s1, s2, h1, h2] = roots(p.v, k), X = (q: Pt): Pt => (front ? [100 + q[0], q[1]] : q), M = (q: Pt): Pt => [100 - q[0], q[1]]
  const limb = (o: Pt, end: Pt, mid: Pt | undefined, len: number, bend: number): Limb3 => (mid ? { o, mid, end } : { o, ...joint(o, end, len, bend) })
  const eb = p.eb ?? (front ? -1 : 1), kb = p.kb ?? -1
  return { v: p.v, top: !!p.top, lin: !!p.lin, k, props: p.props,
    a1: limb(s1, X(p.h), p.el && X(p.el), ARM, eb), l1: limb(h1, X(p.f), p.kn && X(p.kn), LEG, kb),
    a2: p.h2 ? limb(s2, X(p.h2), p.el2 && X(p.el2), ARM, 1) : front ? limb(s2, M(p.h), p.el && M(p.el), ARM, -eb) : null,
    l2: p.f2 ? limb(h2, X(p.f2), p.kn2 && X(p.kn2), LEG, front ? 1 : -1) : front ? limb(h2, M(p.f), p.kn && M(p.kn), LEG, -kb) : null }
}
const turn = (a: number, b: number, k: number) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d * k }
const ang = (a: Pt, b: Pt) => Math.atan2(b[1] - a[1], b[0] - a[0])
const side = (l: Limb3) => Math.sign((l.end[0] - l.o[0]) * (l.mid[1] - l.o[1]) - (l.end[1] - l.o[1]) * (l.mid[0] - l.o[0])) || 1
/** Bàn tay, bàn chân đang tì thì giữ chỗ; tay chân tự do thì xoay theo cung quanh khớp như người thật. */
function blendLimb(o: Pt, A: Limb3, B: Limb3, k: number, lin: boolean, ground: number): Limb3 {
  if (lin) { const d = mixP(A.o, B.o, k), s = (q: Pt): Pt => [q[0] + o[0] - d[0], q[1] + o[1] - d[1]]; return { o, mid: s(mixP(A.mid, B.mid, k)), end: s(mixP(A.end, B.end, k)) } }
  const l1 = mix(dist(A.o, A.mid), dist(B.o, B.mid), k), l2 = mix(dist(A.mid, A.end), dist(B.mid, B.end), k)
  const floor = A.end[1] >= ground && B.end[1] >= ground
  if (floor || dist(A.end, B.end) < 7) {
    const end = mixP(A.end, B.end, k); if (floor && B.end[0] - A.end[0] > 7) end[1] -= 7 * Math.sin(Math.PI * k)
    if (side(A) !== side(B)) return { o, mid: mixP(A.mid, B.mid, k), end }
    const d = Math.max(0.1, dist(o, end)), c = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), a = ang(o, end) + side(A) * Math.acos(c)
    return { o, mid: [o[0] + Math.cos(a) * l1, o[1] + Math.sin(a) * l1], end }
  }
  const a = turn(ang(A.o, A.mid), ang(B.o, B.mid), k), b = turn(ang(A.mid, A.end), ang(B.mid, B.end), k), mid: Pt = [o[0] + Math.cos(a) * l1, o[1] + Math.sin(a) * l1]
  return { o, mid, end: [mid[0] + Math.cos(b) * l2, mid[1] + Math.sin(b) * l2] }
}
/** Dụng cụ nằm sát tay hoặc chân thì đi theo tay, chân đó. */
function blendProps(A: Body, B: Body, N: Body, k: number): Prop[] {
  const J = (b: Body) => [b.a1.end, b.l1.end, b.l1.mid, b.a2?.end ?? b.a1.end], ja = J(A), jb = J(B), jn = J(N)
  const point = (p: Pt, q: Pt, r: number): Pt => {
    if (dist(p, q) < 0.5) return p
    const i = ja.map((x, n) => [Math.max(dist(x, p), dist(jb[n], q)), n]).sort((x, y) => x[0] - y[0])[0]
    if (i[0] > r) return mixP(p, q, k)
    const off = mixP([p[0] - ja[i[1]][0], p[1] - ja[i[1]][1]], [q[0] - jb[i[1]][0], q[1] - jb[i[1]][1]], k); return [jn[i[1]][0] + off[0], jn[i[1]][1] + off[1]]
  }
  return A.props.map((pa, i) => {
    const pb = B.props[i]; if (!pb || pb[0] !== pa[0]) return k < 0.5 ? pa : pb ?? pa
    const a = pa.slice(1) as number[], b = pb.slice(1) as number[]
    if (!a.length && !b.length) return pa
    if (pa[0] === 'bar') { if (!a.length) a.push(...ja[0]); if (!b.length) b.push(...jb[0]) }
    const o = a.map((x, n) => mix(x, b[n] ?? x, k))
    if (['bar', 'barb', 'handle', 'roller', 'sled', 'dbat', 'shoulderpad'].includes(pa[0] as string)) { const q = point([a[0], a[1]], [b[0], b[1]], 30); o[0] = q[0]; o[1] = q[1] }
    if (pa[0] === 'ln') { const q = point([a[0], a[1]], [b[0], b[1]], 6), r = point([a[2], a[3]], [b[2], b[3]], 6); o[0] = q[0]; o[1] = q[1]; o[2] = r[0]; o[3] = r[1] }
    return [pa[0], ...o]
  })
}
export function blend(pa: Pose, pb: Pose, k: number): Body {
  const A = resolve(pa), B = resolve(pb); if (k <= 0) return A; if (k >= 1) return B
  const a = A.k, b = B.k, t: Trunk = { hip: mixP(a.hip, b.hip, k), t: mix(a.t, b.t, k), tor: mix(a.tor, b.tor, k), bow: mix(a.bow, b.bow, k), shr: mix(a.shr, b.shr, k), hd: mixP(a.hd, b.hd, k), rot: mix(a.rot, b.rot, k), heel: a.heel == null && b.heel == null ? null : mix(a.heel ?? 6, b.heel ?? 6, k) }
  const [s1, s2, h1, h2] = roots(A.v, t), L = A.lin, two = (o: Pt, x: Limb3 | null, y: Limb3 | null, x1: Limb3, y1: Limb3, g: number) => (x || y ? blendLimb(o, x ?? x1, y ?? y1, k, L, g) : null)
  const N: Body = { v: A.v, top: A.top, k: t, lin: L, a1: blendLimb(s1, A.a1, B.a1, k, L, 140), a2: two(s2, A.a2, B.a2, A.a1, B.a1, 140), l1: blendLimb(h1, A.l1, B.l1, k, L, 130), l2: two(h2, A.l2, B.l2, A.l1, B.l1, 130), props: [] }
  N.props = blendProps(A, B, N, k); return N
}
/** Chuyển động tròn: đạp xe, xoay vai, xoay cổ tay. `turnAt` chạy từ 0 đến 1. */
function spin(p: Pose, turnAt: number): Body {
  const a = turnAt * 2 * Math.PI, pt = (c: number[], s: number): Pt => [c[0] + s * c[2] * Math.cos(a), c[1] + s * c[3] * Math.sin(a)], off = p.v === 'f' ? 100 : 0
  const q = { ...p }; if (p.cyc) { q.f = pt(p.cyc, 1); q.kn = undefined; if (p.f2 && p.f2[1] < 145) q.f2 = pt(p.cyc, -1) } if (p.hcyc) { const h = pt(p.hcyc, 1); q.h = [h[0] - off, h[1]] }
  return resolve(q)
}
function Figure({ b, ms }: { b: Body; ms: Muscle[] }) {
  const c = 'var(--fig)', far = 'var(--figfar)', hot = 'var(--muscle)', has = (...m: Muscle[]) => m.some(x => ms.includes(x)), { k } = b
  const arm = has(...ARMS) ? hot : c, fore = has('forearms') ? hot : c, thigh = has('quads', 'hamstrings', 'adductors', 'abductors', 'hip_flexors') ? hot : c, shin = has('calves') ? hot : c
  const floor = !b.top && <line x1="4" y1="151" x2="196" y2="151" stroke="var(--line)" strokeWidth="2" />
  const patch = (x: number, y: number, rx: number, ry: number, rot = 0) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={hot} transform={rot ? `rotate(${rot} ${x} ${y})` : undefined} />
  const gear = b.props.map((x, i) => <Gear key={i} p={x} hand={b.a1.end} hand2={b.a2?.end ?? b.a1.end} front={b.v === 'f'} />), behind = b.props.map((x, i) => BEHIND.has(x[0] as string) && gear[i])
  const hip = k.hip
  if (b.v === 'f') {
    const up = k.tor + k.shr * 0.3, limbL = (l: Limb3, s: number) => <><Limb pts={[l.o, l.mid]} w={11} c={thigh} /><Limb pts={[l.mid, l.end]} w={8.5} c={shin} /><Limb pts={[l.end, [l.end[0] + 6 * s, l.end[1] + 2]]} w={6} c={c} /></>
    const limbA = (l: Limb3) => <><Limb pts={[l.o, l.mid]} w={8} c={arm} /><Limb pts={[l.mid, l.end]} w={6.5} c={fore} />{has('delt_front', 'delt_side', 'delt_rear', 'rotator_cuff') && patch(l.o[0], l.o[1], 6.5, 6.5)}</>
    return <>{floor}{behind}
      <g transform={`translate(${hip[0]} ${hip[1]}) rotate(${k.t})`}><path d={`M-16 ${-up} L16 ${-up} L10 3 L-10 3Z`} fill={c} stroke={c} strokeWidth="7" strokeLinejoin="round" />
        {has('chest_upper', 'chest_mid', 'chest_lower') && <>{patch(-8, 11 - up, 7, 6)}{patch(8, 11 - up, 7, 6)}</>}{has('lats', 'mid_back') && <>{patch(-10, 21 - up, 5, Math.min(12, up / 2), -8)}{patch(10, 21 - up, 5, Math.min(12, up / 2), 8)}</>}{has('traps') && <>{patch(-9, -up, 8, 4, -14)}{patch(9, -up, 8, 4, 14)}</>}
        {has('abs', 'obliques') && patch(0, -14, 7, 11)}{has('glutes') && <>{patch(-7, 0, 6, 5)}{patch(7, 0, 6, 5)}</>}</g>
      {limbL(b.l1, 1)}{limbL(b.l2!, -1)}
      <g transform={`translate(${hip[0]} ${hip[1]}) rotate(${k.t}) translate(${k.hd[0]} ${k.hd[1] - up})`}><line x1={-k.hd[0]} y1={-k.hd[1]} x2="0" y2="-8" stroke={has('neck') ? hot : c} strokeWidth="8" strokeLinecap="round" /><ellipse cx="0" cy="-17" rx="8.5" ry="10.5" fill={c} transform={`rotate(${k.rot} 0 -8)`} /></g>
      {limbA(b.a1)}{limbA(b.a2!)}{b.props.map((x, i) => !BEHIND.has(x[0] as string) && gear[i])}</>
  }
  const r = (k.t * Math.PI) / 180, ux = Math.sin(r), uy = -Math.cos(r), fx = -uy, fy = ux, sh = b.a1.o
  const at = (along: number, out: number): Pt => [hip[0] + ux * along + fx * out, hip[1] + uy * along + fy * out]
  const head = at(k.tor + 19, 2), hx = head[0] + k.hd[0], hy = head[1] + k.hd[1]
  const foot = (m: Pt, e: Pt): Pt => { const a = Math.atan2(e[1] - m[1], e[0] - m[0]); if (k.heel !== null && e[1] > 120) return [e[0] + 11, e[1] + (k.heel < 0 ? k.heel * -0.7 : k.heel > 6 ? 6 - k.heel : 0)]; return e[1] > 138 ? [e[0] + 11, Math.min(149, e[1] + 2)] : [e[0] + Math.cos(a - 1.4) * 11, e[1] + Math.sin(a - 1.4) * 11] }
  const spot = (m: Muscle[], along: number, out: number, rx: number, ry: number) => { const [x, y] = at(along, out + k.bow * 0.9); return has(...m) && patch(x, y, rx, ry, k.t) }
  const lo = at(3, 0), hi = at(k.tor - 5, 0), md = at(k.tor / 2, k.bow * 2), late = (x: Prop) => x[0] === 'bar' && x.length > 1
  return <>{floor}{behind}
    {b.l2 && <><Limb pts={[hip, b.l2.mid]} w={11} c={far} /><Limb pts={[b.l2.mid, b.l2.end, foot(b.l2.mid, b.l2.end)]} w={7.5} c={far} /></>}{b.a2 && <Limb pts={[sh, b.a2.mid, b.a2.end]} w={7} c={far} />}
    <path d={`M${lo} Q${md} ${hi}`} fill="none" stroke={c} strokeWidth="19" strokeLinecap="round" /><Limb pts={[at(k.tor, 0), [mix(at(k.tor, 0)[0], hx, 0.6), mix(at(k.tor, 0)[1], hy, 0.6)]]} w={8} c={has('neck') ? hot : c} /><circle cx={hx} cy={hy} r="9.5" fill={c} />
    {spot(['chest_upper', 'chest_mid', 'chest_lower'], 32, 7, 4, 9)}{spot(['lats', 'mid_back', 'traps'], 28, -7, 4, 12)}{spot(['lower_back'], 10, -7, 3.5, 8)}{spot(['abs', 'obliques'], 15, 7, 3.5, 11)}
    <Limb pts={[hip, b.l1.mid]} w={12} c={thigh} /><Limb pts={[b.l1.mid, b.l1.end]} w={9} c={shin} /><Limb pts={[b.l1.end, foot(b.l1.mid, b.l1.end)]} w={6} c={c} />{spot(['glutes'], -1, -7, 6, 8)}
    {b.props.map((x, i) => late(x) && gear[i])}
    <Limb pts={[sh, b.a1.mid]} w={8.5} c={arm} /><Limb pts={[b.a1.mid, b.a1.end]} w={7} c={fore} />{has('delt_front', 'delt_side', 'delt_rear', 'rotator_cuff') && patch(sh[0], sh[1], 6, 6)}
    {b.props.map((x, i) => !BEHIND.has(x[0] as string) && !late(x) && gear[i])}</>
}
const P = poses as unknown as Record<string, Pose[]>
export const frames = (id: string) => P[id]?.length ?? 0
/** at: vị trí trên chuỗi tư thế, ví dụ 0 là tư thế đầu, 0.5 là giữa tư thế đầu và tư thế hai */
function bodyAt(id: string, at: number) { const q = P[id], i = Math.min(q.length - 2, Math.max(0, Math.floor(at))); return blend(q[i], q[i + 1], at - i) }
export const PoseSVG = ({ id, i, ms, label, className = '', body }: { id: string; i: number; ms: Muscle[]; label: string; className?: string; body?: Body }) => {
  const turn = P[id][0].top ? 'rotate(-90 100 68)' : isMirrored(id) ? 'translate(200 0) scale(-1 1)' : undefined
  return <svg viewBox="0 -20 200 176" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} className={className}><g transform={turn}><Figure b={body ?? bodyAt(id, i)} ms={ms} /></g></svg>
}

/** Nhịp chạy theo loại bài: cardio và bài đi bộ chạy liên tục, giãn cơ giữ lâu ở cuối tầm. */
function pace(ex: Exercise, n: number) {
  if (ex.type === 'cardio' || ex.id.endsWith('-carry') || ['farmers-walk', 'sled-push', 'sled-pull', 'bear-crawl', 'walking-knee-hug', 'flutter-kick', 'mountain-climber', 'bicycle-crunch', 'jumping-jack'].includes(ex.id)) return n > 2 ? { move: 420, rest: 60, end: 350 } : { move: ex.id.startsWith('rowing') ? 900 : 430, rest: 0, end: 0 }
  if (ex.type === 'stretch' || ex.log === 'time') return { move: 1300, rest: 500, end: 2000 }
  return n > 2 ? { move: 620, rest: 90, end: 900 } : { move: 1000, rest: 300, end: 350 }
}
export function positionAt(ms: number, n: number, p: { move: number; rest: number; end: number }) {
  const inner = Math.max(0, n - 2), one = (n - 1) * p.move + inner * p.rest, total = 2 * one + p.rest + p.end
  let t = ms % total; if (t < p.rest) return 0; t -= p.rest
  const walk = (x: number) => { for (let i = 0; i < n - 1; i++) { if (x < p.move) { const k = x / p.move; return i + (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2) } x -= p.move; if (i < n - 2) { if (x < p.rest) return i + 1; x -= p.rest } } return n - 1 }
  if (t < one) return walk(t); t -= one
  if (t < p.end) return n - 1
  return n - 1 - walk(t - p.end)
}
/** Boxing chạy một chiều: ra đòn nhanh, dừng ngắn ở mỗi khung, nghỉ ở thế thủ. Khung cuối trùng khung đầu nên lặp liền mạch. */
const HIT = 230, HOLD = 110, GUARD = 650
export function loopAt(ms: number, n: number, guard = GUARD) {
  const t = ms % ((n - 1) * (HIT + HOLD) + guard) - guard; if (t < 0) return 0
  const i = Math.floor(t / (HIT + HOLD)), k = Math.min(1, (t - i * (HIT + HOLD)) / HIT); return i + 1 - (1 - k) ** 2
}
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export function Animated({ ex, pose = ex.id, className = '' }: { ex: Exercise; pose?: string; className?: string }) {
  const q = P[pose], [ms, set] = useState(0), circ = !!(q[0].cyc ?? q[0].hcyc)
  useEffect(() => { let h = 0, t0 = 0, last = 0; const f = (t: number) => { t0 ||= t; if (t - last > 30) { last = t; set(t - t0) } h = requestAnimationFrame(f) }; h = requestAnimationFrame(f); return () => cancelAnimationFrame(h) }, [pose])
  const body = circ ? spin(q[0], (ms / (ex.type === 'cardio' ? 1100 : 2600)) % 1) : undefined
  return <PoseSVG id={pose} i={pose.startsWith('boxing-') ? loopAt(ms, q.length, ['boxing-punch-out', 'boxing-bag-burnout', 'boxing-skip'].includes(pose) ? 0 : GUARD) : positionAt(ms, q.length, pace(ex, q.length))} body={body} ms={ex.primary} label={`Hình chuyển động: ${ex.name}`} className={className} />
}
const VIEW = (q: Pose[]) => (q[0].top ? 'Nhìn từ trên xuống' : q[0].v === 'f' ? 'Nhìn từ phía trước' : 'Nhìn từ bên cạnh')
export function Illustration({ ex }: { ex: Exercise }) {
  const [run, setRun] = useState(() => !still()), [alt, setAlt] = useState(false), pose = alt ? ex.id + '~2' : ex.id, q = P[pose]
  if (!q) return <div className="rounded-xl bg-surface p-3"><BodyMap primary={ex.primary} secondary={ex.secondary} className="h-60" /><p className="pt-2 text-center text-sm text-ink2">Đỏ đậm: cơ chính. Đỏ nhạt: cơ phụ.</p></div>
  return <div className="rounded-2xl bg-surface p-3">
    {run ? <Animated ex={ex} pose={pose} className="mx-auto max-h-[46dvh] w-full" /> : <div className="grid grid-cols-2 gap-2">{q.map((_, i) => <figure key={i}><PoseSVG id={pose} i={i} ms={ex.primary} label={`${ex.name}: bước ${i + 1}`} className="w-full" /><figcaption className="text-center text-sm text-ink2">{q.length === 2 ? (i ? 'Kết thúc' : 'Bắt đầu') : `Bước ${i + 1}`}</figcaption></figure>)}</div>}
    <p className="mt-1 text-sm text-ink2">{VIEW(q)}. Đỏ: cơ chính. Hình minh họa đơn giản, làm theo phần hướng dẫn bên dưới.</p>
    <div className="mt-2 flex flex-wrap gap-2">{P[ex.id + '~2'] && <button type="button" className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-surface2 px-4 font-medium" onClick={() => setAlt(!alt)}><RefreshCw size={18} />Đổi góc nhìn</button>}<button type="button" className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-surface2 px-4 font-medium" onClick={() => setRun(!run)}>{run ? <><Pause size={18} />Dừng</> : <><Play size={18} />Chạy</>}</button></div>
  </div>
}
const BM = moves as unknown as { guard: Pose; moves: Record<string, Pose[]> }
/** Chuỗi khung của một combo, kèm số thứ tự đòn của từng khung (-1 là thế thủ). Né xong đấm luôn, không về thế thủ. */
export function comboFrames(seq: string[]) {
  const q: Pose[] = [BM.guard], at: number[] = [-1]
  seq.forEach((t, i) => { BM.moves[t].forEach(p => { q.push(p); at.push(i) }); if (i === seq.length - 1 || !['sr', 'sl', 'ro', 'pu'].includes(t)) { q.push(BM.guard); at.push(i === seq.length - 1 ? -1 : i) } })
  return { q, at }
}
/** Combo chuyển động; `onMove` báo đòn đang ra để tô sáng ký hiệu */
export function ComboFigure({ seq, run, onMove, className = '' }: { seq: string[]; run: boolean; onMove: (i: number) => void; className?: string }) {
  const { q, at } = useMemo(() => comboFrames(seq), [seq]), [ms, set] = useState(0)
  useEffect(() => { if (!run) return; let h = 0, t0 = 0, last = 0; const f = (t: number) => { t0 ||= t; if (t - last > 30) { last = t; set(t - t0) } h = requestAnimationFrame(f) }; h = requestAnimationFrame(f); return () => cancelAnimationFrame(h) }, [seq, run])
  const x = run ? loopAt(ms, q.length, 900) : 1, i = Math.min(q.length - 2, Math.floor(x)), cur = at[Math.min(at.length - 1, Math.ceil(x))]
  useEffect(() => onMove(cur), [cur])
  return <PoseSVG id="boxing-jab" i={0} body={blend(q[i], q[i + 1], x - i)} ms={[]} label={`Hình chuyển động: combo ${seq.length} động tác`} className={className} />
}
/** Bài có hình chuyển động; bài tự tạo thì không */
export const hasPose = (id: string) => !!P[id]
export const Thumb = ({ ex }: { ex: Exercise }) => <span className="block size-14 shrink-0 overflow-hidden rounded-lg bg-surface2" aria-hidden="true">{P[ex.id] ? <PoseSVG id={ex.id} i={1} ms={ex.primary} label="" className="size-full" /> : <BodyMap primary={ex.primary} secondary={ex.secondary} sides={['traps', 'lats', 'mid_back', 'lower_back', 'delt_rear', 'rotator_cuff', 'triceps', 'glutes', 'hamstrings', 'calves'].includes(ex.primary[0]) ? ['back'] : ['front']} className="h-full py-0.5" />}</span>
