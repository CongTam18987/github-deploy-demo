import { useState } from 'react'
export interface Pt { label: string; full?: string; v: number }
const nice = (m: number) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(x => x * p).find(x => x >= m)! }
const f = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
const W = 340, H = 150, L = 42, B = 20, T = 8
export function Chart({ data, kind, unit, title }: { data: Pt[]; kind: 'bar' | 'line'; unit: string; title: string }) {
  const [sel, setSel] = useState<number | null>(null)
  if (!data.length) return null
  const vs = data.map(d => d.v), mx = Math.max(...vs), mn = Math.min(...vs)
  let lo = 0, hi = nice(mx)
  if (kind === 'line') { const pad = Math.max((mx - mn) * 0.2, mx * 0.02, 0.5); lo = Math.max(0, mn - pad); hi = mx + pad }
  const iw = W - L - 6, ih = H - T - B, step = iw / data.length, x = (i: number) => L + step * (i + 0.5), y = (v: number) => T + ih * (1 - (v - lo) / (hi - lo || 1))
  const i = sel != null && sel < data.length ? sel : data.length - 1, d = data[i], every = Math.ceil(data.length / 6), bw = Math.min(24, step - 2)
  const pick = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setSel(Math.min(data.length - 1, Math.max(0, Math.floor((((e.clientX - r.left) / r.width) * W - L) / step)))) }
  return <figure>
    <figcaption className="flex items-baseline justify-between gap-2"><span className="font-medium">{title}</span><span className="text-right text-sm text-ink2" aria-live="polite">{d.full ?? d.label}: <b className="text-ink">{f(d.v)} {unit}</b></span></figcaption>
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full touch-pan-y" role="img" aria-label={`${title}. Mới nhất: ${f(data[data.length - 1].v)} ${unit}`} onPointerMove={pick} onPointerDown={pick}>
      {[0, 0.5, 1].map(k => { const v = lo + (hi - lo) * k; return <g key={k}><line x1={L} x2={W - 6} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={L - 5} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--ink2)">{f(v)}</text></g> })}
      {kind === 'bar' ? data.map((p, k) => { const h = y(0) - y(p.v), r = Math.min(4, h); return h > 0 && <path key={k} d={`M${x(k) - bw / 2} ${y(0)} v${-(h - r)} q0 ${-r} ${r} ${-r} h${bw - 2 * r} q${r} 0 ${r} ${r} v${h - r}Z`} fill="var(--s1)" opacity={sel != null && k !== i ? 0.5 : 1} /> })
        : <>{sel != null && <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--edge)" strokeDasharray="3 3" />}<polyline fill="none" stroke="var(--s1)" strokeWidth="2" strokeLinejoin="round" points={data.map((p, k) => `${x(k)},${y(p.v)}`).join(' ')} /><circle cx={x(i)} cy={y(d.v)} r="5" fill="var(--s1)" stroke="var(--surface)" strokeWidth="2" /></>}
      {data.map((p, k) => (data.length - 1 - k) % every === 0 && <text key={k} x={x(k)} y={H - 5} textAnchor="middle" fontSize="11" fill="var(--ink2)">{p.label}</text>)}
    </svg>
    <details className="text-sm"><summary className="flex min-h-12 cursor-pointer items-center text-link">Xem dạng bảng</summary><table className="w-full"><tbody>{[...data].reverse().map((p, k) => <tr key={k} className="border-t border-line"><td className="py-2">{p.full ?? p.label}</td><td className="text-right">{f(p.v)} {unit}</td></tr>)}</tbody></table></details>
  </figure>
}
export function Split({ a, b, title, hint }: { a: [string, number]; b: [string, number]; title: string; hint: string }) {
  const t = a[1] + b[1], p = t ? Math.round((a[1] / t) * 100) : 0
  return <div><div className="font-medium">{title}</div>{t ? <><div className="mt-2 flex h-5 gap-0.5" role="img" aria-label={`${a[0]} ${p}%, ${b[0]} ${100 - p}%`}><div className="rounded-l bg-s1" style={{ width: `${p}%` }} /><div className="rounded-r bg-s2" style={{ width: `${100 - p}%` }} /></div>
    <div className="mt-1 flex flex-wrap justify-between gap-x-4 text-sm"><span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-s1" />{a[0]}: {a[1]} hiệp ({p}%)</span><span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-s2" />{b[0]}: {b[1]} hiệp ({100 - p}%)</span></div><p className="mt-1 text-sm text-ink2">{hint}</p></> : <p className="text-sm text-ink2">Chưa có hiệp nào trong 4 tuần gần đây.</p>}</div>
}
