import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Search, Star, X } from 'lucide-react'
import type { Exercise, Group } from '../types'
import { useStore } from '../lib/store'
import { allExercises, available, EQ, EQUIPMENT, getEx, search } from '../lib/data'
import { DIFF, GROUPS, VGROUPS, type VGroup } from '../lib/labels'
import { db } from '../lib/db'
import { toggleFav } from '../lib/actions'
import { Btn, Chip, Empty, IconBtn, Sheet, Tag, toast, Toggle } from './ui'
import { PoseSVG, Thumb } from './PoseFigure'
import { calcPlates, toUnit, volumeLevel } from '../lib/logic'
import { vn } from '../lib/format'

const visuals = import.meta.glob<string>('../assets/visuals/*.webp', { eager: true, import: 'default', query: '?url' })
/** Bản mờ rất nhỏ của ảnh chào, hiện ngay trong lúc ảnh thật đang tải */
const BLUR = 'data:image/webp;base64,UklGRsgAAABXRUJQVlA4ILwAAABwBgCdASoYACsAPulgp02pJaOiNVgIASAdCWUAzrAWbO0zWK8X8pJasRXUrUOryUAJMgltWkVQyBjojAAA/vQm0WOtOkmdOweA5JxGSCuWNMLI7D5AY6hJsPUifOx+EgFk/X9YAG3IKX2oUje0J0UQycc/FiyttN/jvbIItu94PRZho8Ek3V53m2n/BJNt225QEd1orukVuExiTJQmGpjyHvGxPxDn3qGNlfv2r1t6B11xs+rMrgnEe0AAAA=='
/** Ảnh key visual trong src/assets/visuals; giáo án tự tạo dùng hình vẽ của app. */
export function Cover({ name = 'custom', className = '', children }: { name?: string; className?: string; children?: ReactNode }) {
  const url = visuals[`../assets/visuals/${name}.webp`]
  return <div data-theme="dark" className={`relative isolate overflow-hidden bg-[#14181f] text-[#f1f3f5] ${className}`}>
    {url ? <><img src={url} alt="" fetchPriority={name === 'welcome' ? 'high' : undefined} style={name === 'welcome' ? { background: `center top / cover url(${BLUR})` } : undefined} className={`absolute inset-0 -z-10 size-full object-cover ${name === 'welcome' ? 'object-top' : name === 'home' || name === 'rest' ? 'object-right' : 'object-right-top'}`} />{name !== 'welcome' && <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#101318] via-[#101318]/85 via-55% to-[#101318]/5" />}</>
      : <><div className="absolute -right-16 -z-10 h-full w-3/5 -skew-x-12 bg-[#272e39]" /><PoseSVG id="overhead-press" i={1} ms={getEx('overhead-press').primary} label="" className="absolute -right-3 bottom-0 -z-10 h-[92%]" /></>}
    {children}
  </div>
}
export function ExRow({ ex, right, onClick, sub }: { ex: Exercise; right?: ReactNode; onClick?: () => void; sub?: ReactNode }) {
  const body = <><Thumb ex={ex} /><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{ex.name}</span><span className="block text-sm text-ink2">{sub ?? `${GROUPS[ex.group]} · ${DIFF[ex.difficulty]} · ${ex.equipment.map(q => EQ.get(q)?.name).join(', ')}`}</span>{ex.needsCoach && <Tag tone="bad">Cần HLV hướng dẫn</Tag>}</span></>
  const c = 'flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 text-left active:opacity-70'
  return <div className="flex items-center">{onClick ? <button type="button" className={c} onClick={onClick}>{body}</button> : <Link className={c} to={`/bai-tap/${ex.id}`}>{body}</Link>}{right}</div>
}
export function FavBtn({ id }: { id: string }) { const on = useStore().favs.has(id); return <IconBtn label={on ? 'Bỏ yêu thích' : 'Lưu yêu thích'} aria-pressed={on} onClick={() => { void toggleFav(id); if (on) toast(`Đã bỏ ${getEx(id).name} khỏi yêu thích.`, { label: 'Hoàn tác', fn: () => void db.favorites.put({ exerciseId: id }) }) }}><Star className={on ? 'fill-accent text-link' : 'text-ink2'} /></IconBtn> }
export const SearchBox = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 text-ink2" /><input className="field !px-11" type="text" enterKeyHint="search" aria-label="Tìm bài tập" placeholder="Ví dụ: day nguc, squat" value={value} onChange={e => onChange(e.target.value)} />{value && <IconBtn label="Xóa từ khóa" className="absolute right-0 top-0" onClick={() => onChange('')}><X /></IconBtn>}</div>
export function Picker({ open, onClose, onPick, title = 'Chọn bài tập' }: { open: boolean; onClose: () => void; onPick: (e: Exercise) => void; title?: string }) {
  const { gym, customCount } = useStore(), [q, setQ] = useState(''), [g, setG] = useState<Group | ''>(''), [only, setOnly] = useState(true), [n, setN] = useState(30)
  const list = useMemo(() => search(allExercises().filter(e => (!g || e.group === g) && (!only || available(e, gym))), q), [q, g, only, gym, customCount])
  return <Sheet open={open} onClose={onClose} title={title}>
    <SearchBox value={q} onChange={v => { setQ(v); setN(30) }} />
    <select className="field" aria-label="Nhóm bài" value={g} onChange={e => { setG(e.target.value as Group); setN(30) }}><option value="">Tất cả nhóm</option>{Object.entries(GROUPS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
    <Toggle label="Chỉ bài tập được" hint={`Theo dụng cụ của "${gym.name}"`} on={only} onChange={setOnly} />
    {list.length ? <div className="divide-y divide-line">{list.slice(0, n).map(e => <ExRow key={e.id} ex={e} onClick={() => { onPick(e); onClose() }} />)}</div> : <Empty title="Không có bài phù hợp">Thử từ khóa khác hoặc tắt lọc theo phòng gym.</Empty>}
    {list.length > n && <Btn className="w-full" onClick={() => setN(n + 40)}>Xem thêm {list.length - n} bài</Btn>}
  </Sheet>
}
export const EQ_CATS: Record<string, string> = { free: 'Tạ tự do', machine: 'Máy', rack: 'Khung và ghế', cardio: 'Cardio', accessory: 'Phụ kiện', none: 'Không dụng cụ' }
export const EquipmentPicker = ({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) => <div className="space-y-3">{Object.entries(EQ_CATS).filter(([c]) => c !== 'none').map(([c, t]) => <fieldset key={c}><legend className="mb-1 text-sm font-medium">{t}</legend><div className="flex flex-wrap gap-2">{EQUIPMENT.filter(e => e.category === c && e.id !== 'none').map(e => <Chip key={e.id} on={value.includes(e.id)} onClick={() => onChange(value.includes(e.id) ? value.filter(x => x !== e.id) : [...value, e.id])}>{e.name}</Chip>)}</div></fieldset>)}</div>
export function LevelTag({ v, n }: { v: VGroup; n: number }) { const l = volumeLevel(v, n, useStore().settings.goal); return <Tag tone={l.level === 'mid' ? 'good' : l.level === 'high' ? 'bad' : ''}>{l.label}</Tag> }
export function VolumeBars({ sets }: { sets: Record<VGroup, number> }) {
  const { goal } = useStore().settings
  return <ul className="space-y-3">{(Object.keys(VGROUPS) as VGroup[]).map(v => { const l = volumeLevel(v, sets[v], goal), max = Math.max(l.hi * 1.3, sets[v]); return <li key={v}><div className="flex items-center justify-between gap-2"><span>{VGROUPS[v]}</span><span className="flex items-center gap-2 text-sm"><b>{vn(sets[v])}/{l.lo}–{l.hi} hiệp</b><LevelTag v={v} n={sets[v]} /></span></div><div className="relative mt-1 h-2.5 rounded bg-surface2"><div className="absolute inset-y-0 rounded bg-goodbg" style={{ left: `${(l.lo / max) * 100}%`, width: `${((l.hi - l.lo) / max) * 100}%` }} /><div className="absolute inset-y-0.5 left-0 rounded bg-s1" style={{ width: `${(sets[v] / max) * 100}%` }} /></div></li> })}</ul>
}
/** Bánh tạ cần lắp mỗi bên, tính theo đơn vị hiển thị */
export function PlateView({ total, bar }: { total: number; bar: number }) {
  const { gym, settings: { unit } } = useStore(), r = calcPlates(total, bar, gym.plates.map(p => Math.round(toUnit(p, unit) * 4) / 4)), mx = Math.max(...r.perSide, 1)
  const n = r.perSide.reduce<Map<number, number>>((a, p) => a.set(p, (a.get(p) ?? 0) + 1), new Map())
  return <div><div className="flex h-28 items-center overflow-x-auto" aria-hidden="true"><div className="h-3 w-10 shrink-0 bg-edge" /><div className="h-6 w-2 shrink-0 bg-ink2" />{r.perSide.map((p, i) => <div key={i} className="num ml-0.5 flex w-9 shrink-0 items-center justify-center rounded bg-accent text-base text-onaccent" style={{ height: 44 + (p / mx) * 60 }}>{vn(p, 2)}</div>)}<div className="h-3 min-w-8 flex-1 bg-edge" /></div>
    <p className="text-center font-medium">{r.perSide.length ? <>Mỗi bên: {[...n].map(([p, c]) => `${c} × ${vn(p, 2)}`).join(' + ')} {unit}</> : 'Chỉ dùng thanh, không lắp bánh.'}</p>
    {!r.exact && <p className="mt-1 text-center text-sm text-bad">Không lắp được đúng {vn(total, 2)} {unit} với bánh của "{gym.name}". Gần nhất là {vn(r.total, 2)} {unit}.</p>}</div>
}
export const Safety = () => <div className="rounded-xl bg-surface2 p-4 text-sm"><b>An toàn.</b> Có chấn thương, bệnh nền, đang mang thai hoặc lâu chưa vận động: hỏi bác sĩ trước khi tập. Dừng ngay khi đau nhói, chóng mặt, khó thở bất thường hoặc đau ngực; đau ngực không giảm thì gọi cấp cứu 115.</div>
