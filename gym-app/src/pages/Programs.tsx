import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Copy, GripVertical, Link2, Plus, Share2, Trash2, Unlink2 } from 'lucide-react'
import type { Exercise, Gym, Program, ProgramDay, ProgramItem } from '../types'
import { useStore } from '../lib/store'
import { db, patchSettings } from '../lib/db'
import { available, getEx, hasEx, PROGRAMS } from '../lib/data'
import { currentPhase, defaultTarget, fitDay, itemSets, programFit, programWeek, retarget, targetUnit, uid, workoutFromDay } from '../lib/logic'
import { startWorkout } from '../lib/actions'
import { secs, targetText } from '../lib/format'
import { Btn, Card, Chip, Confirm, Empty, Field, H2, IconBtn, Page, Sheet, Stepper, Tag, toast } from '../components/ui'
import { ShareProgram } from '../components/share'
import { decodeProgram, linkCode } from '../lib/share'
import { Cover, Picker } from '../components/shared'
import { Thumb } from '../components/PoseFigure'

const cloneDay = (d: ProgramDay, name = d.name): ProgramDay => { const m = new Map<string, string>(); return { id: uid(), name, items: d.items.map(i => ({ ...i, id: uid(), supersetId: i.supersetId ? m.get(i.supersetId) ?? (m.set(i.supersetId, uid()), m.get(i.supersetId)!) : null })) } }
/** Superset phải gồm ít nhất 2 bài đứng liền nhau. */
const tidy = (items: ProgramItem[]) => items.map((x, i) => (x.supersetId && items[i - 1]?.supersetId !== x.supersetId && items[i + 1]?.supersetId !== x.supersetId ? { ...x, supersetId: null } : x))
const fitText = (p: Program, g: Gym) => { const f = programFit(p, g); return !f.total ? 'Chưa có bài tập.' : f.ok === f.total ? 'Hợp với dụng cụ của bạn.' : `Tập được ${f.ok}/${f.total} bài với dụng cụ hiện có, bài còn lại app sẽ thay.` }
export function Programs() {
  const { programs, settings, gym } = useStore(), nav = useNavigate()
  const share = (p: Program) => { const f = programFit(p, gym); return p.builtin && f.total ? f.ok / f.total : 2 }
  const create = async () => { const p: Program = { id: 'p-' + uid(), name: 'Giáo án mới', desc: '', level: '', weeks: null, phases: [], days: [{ id: uid(), name: 'Buổi 1', items: [] }], builtin: false, createdAt: Date.now() }; await db.programs.put(p); nav(`/giao-an/${p.id}/sua`) }
  return <Page title="Giáo án" right={<Btn v="ghost" onClick={create}><Plus size={20} />Tạo mới</Btn>}>
    {[...programs].sort((a, b) => Number(b.id === settings.activeProgramId) - Number(a.id === settings.activeProgramId) || share(b) - share(a)).map(p => <Link key={p.id} to={`/giao-an/${p.id}`} className="block overflow-hidden rounded-2xl bg-surface active:opacity-80"><Cover name={p.cover} className="flex min-h-44 flex-col justify-end p-4">{p.id === settings.activeProgramId && <div className="mb-auto"><Tag tone="accent">Đang theo</Tag></div>}<h2 className="max-w-[62%] text-2xl font-bold leading-tight">{p.name}</h2><p className="mt-1 max-w-[62%] text-sm text-[#d5dbe2]">{p.days.length} buổi{p.weeks ? `, ${p.weeks} tuần` : ''}{p.level ? `. ${p.level}` : ''}</p></Cover><p className="p-4 text-ink2">{p.desc} {fitText(p, gym)}</p></Link>)}
    <Link to="/giao-an/nhap" className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-surface2 font-medium"><Link2 size={20} />Nhập giáo án từ link</Link>
  </Page>
}
type Incoming = Awaited<ReturnType<typeof decodeProgram>>
export function ImportProgram() {
  const [sp, setSp] = useSearchParams(), { gym, settings } = useStore(), nav = useNavigate(), code = sp.get('d') ?? '', [x, setX] = useState<Incoming | null>(null), [err, setErr] = useState(''), [text, setText] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { setX(null); setErr(''); if (!code) return; let dead = false; decodeProgram(code).then(r => { if (!dead) setX(r) }, e => { if (!dead) setErr((e as Error).message) }); return () => { dead = true } }, [code])
  const name = (id: string) => x?.custom.find(e => e.id === id) ?? getEx(id), home = settings.onboarded ? '/giao-an' : '/'
  const save = async () => { if (!x || busy) return; setBusy(true); await db.transaction('rw', db.programs, db.customExercises, async () => { await db.customExercises.bulkPut(x.custom); await db.programs.put(x.program) }); toast(`Đã thêm giáo án ${x.program.name}.`); nav(settings.onboarded ? `/giao-an/${x.program.id}` : '/', { replace: true }) }
  if (!x) return <Page title="Nhập giáo án" back={home}>{code && !err ? <p className="text-ink2">Đang đọc link…</p> : <Card className="space-y-3"><Field label="Dán link giáo án" error={err}><textarea className="field" rows={3} aria-invalid={!!err} value={text} onChange={e => { setErr(''); setText(e.target.value) }} /></Field><Btn v="primary" className="w-full" onClick={() => { const c = linkCode(text); if (c) setSp({ d: c }, { replace: true }); else setErr('Chưa thấy link giáo án. Link đúng có chữ "giao-an/nhap?d=".') }}>Xem trước</Btn></Card>}</Page>
  const p = x.program
  return <Page title="Xem trước giáo án" back={home}>
    <Cover name={p.cover} className="flex min-h-44 flex-col justify-end rounded-2xl p-4"><h2 className="max-w-[62%] text-2xl font-bold leading-tight">{p.name}</h2><p className="mt-1 max-w-[62%] text-sm text-[#d5dbe2]">{p.days.length} buổi{p.weeks ? `, ${p.weeks} tuần` : ''}{p.level ? `. ${p.level}` : ''}</p></Cover>
    {p.desc && <p>{p.desc}</p>}<p className="text-sm text-ink2">Giáo án do người khác gửi, app không kiểm tra độ phù hợp. Nhập vào không đổi giáo án bạn đang theo.{x.custom.length > 0 && ` Kèm ${x.custom.length} bài tự tạo: ${x.custom.map(e => e.name).join(', ')}.`}{settings.onboarded && hasEx(p.days[0].items[0]?.exerciseId ?? '') && !x.custom.length && ` ${fitText(p, gym)}`}</p>
    <Btn v="primary" className="w-full !min-h-14" disabled={busy} onClick={save}>Nhập giáo án này</Btn>
    {p.days.map(d => <Card key={d.id}><H2>{d.name}</H2><ul className="divide-y divide-line">{d.items.map(i => { const e = name(i.exerciseId); return <li key={i.id} className="flex min-h-14 items-center gap-3 py-2"><Thumb ex={e} /><span className="flex-1">{e.name}</span><span className="num text-lg">{i.sets} × {targetText(targetUnit(e), i.repMin, i.repMax)}</span></li> })}</ul></Card>)}
  </Page>
}
export function ProgramDetail() {
  const { id } = useParams(), { programs, settings, history, gym, ctx } = useStore(), nav = useNavigate(), p = programs.find(x => x.id === id), [ask, setAsk] = useState<'del' | 'reset' | null>(null), [share, setShare] = useState(false)
  if (!p) return <Page title="Giáo án" back="/giao-an"><Empty title="Không tìm thấy giáo án này" /></Page>
  const on = settings.activeProgramId === p.id, week = programWeek(p, history), phase = currentPhase(p, week), base = PROGRAMS.find(x => x.id === p.id), orig = base && retarget(base, base, settings.goal, settings.level)
  const dup = async () => { const c: Program = { ...structuredClone(p), id: 'p-' + uid(), name: `${p.name} (bản sao)`, builtin: false, createdAt: Date.now(), days: p.days.map(d => cloneDay(d)) }; await db.programs.put(c); toast('Đã nhân bản giáo án.'); nav(`/giao-an/${c.id}/sua`) }
  return <Page title={p.name} back="/giao-an">
    <Cover name={p.cover} className="flex min-h-48 flex-col justify-end rounded-2xl p-4"><p className="max-w-[62%] font-medium">{p.days.length} buổi{p.weeks ? `, ${p.weeks} tuần` : ''}</p>{p.level && <p className="max-w-[62%] text-sm text-[#d5dbe2]">{p.level}</p>}</Cover>
    {p.desc && <p>{p.desc}</p>}
    {on ? <p className="flex items-center gap-2"><Tag tone="accent">Đang theo</Tag>{p.weeks && `Tuần ${Math.min(week, p.weeks)}/${p.weeks}`}</p> : <Btn v="primary" className="w-full !min-h-14" onClick={async () => { await patchSettings({ activeProgramId: p.id }); toast(`Đang theo ${p.name}.`) }}>Theo giáo án này</Btn>}
    <div className="grid grid-cols-2 gap-3"><Btn onClick={() => nav(`/giao-an/${p.id}/sua`)}>Chỉnh sửa</Btn><Btn onClick={dup}><Copy size={18} />Nhân bản</Btn></div>
    {p.days.some(d => d.items.length) && <Btn className="w-full" onClick={() => setShare(true)}><Share2 size={18} />Chia sẻ giáo án</Btn>}<ShareProgram p={p} open={share} onClose={() => setShare(false)} />
    {p.phases.length > 0 && <Card><H2>Các giai đoạn</H2><ol className="space-y-3">{p.phases.map(f => <li key={f.from} className={f === phase && on ? 'border-l-4 border-accent pl-3' : 'pl-4'}><b>Tuần {f.from}–{f.to}: {f.title}</b><p className="text-sm text-ink2">{f.note}</p></li>)}</ol></Card>}
    {p.days.map(d => <Card key={d.id}><H2 right={<Btn disabled={!d.items.length} onClick={() => { const w = workoutFromDay(p, d, ctx); if (!w.entries.length) return toast('Không có bài nào tập được với dụng cụ của phòng gym này.'); void startWorkout(w, nav) }}>Tập buổi này</Btn>}>{d.name}</H2>
      {d.items.length ? <ul className="divide-y divide-line">{fitDay(d, gym, settings.goal, settings.level).map((x, k) => { const i = x.it, ex = x.ex ?? x.from!; return <li key={i.id} className={i.supersetId ? 'border-l-4 border-l-accent pl-2' : ''}><Link to={`/bai-tap/${ex.id}`} className="flex min-h-16 items-center gap-3 py-2"><Thumb ex={ex} /><span className="flex-1">{ex.name}{i.supersetId && d.items[k - 1]?.supersetId !== i.supersetId && <span className="block text-sm text-ink2">Superset</span>}{x.from && <span className="block text-sm text-ink2">{x.ex ? `Thay cho ${x.from.name}` : 'Thiếu dụng cụ, sẽ bỏ qua'}</span>}</span><span className="text-right"><span className="num block text-lg">{itemSets(p, i, on ? week : 1)} × {targetText(targetUnit(ex), i.repMin, i.repMax)}</span>{i.restSec > 0 && <span className="text-sm text-ink2">nghỉ {secs(i.restSec)}</span>}</span></Link></li> })}</ul> : <p className="text-ink2">Chưa có bài tập.</p>}</Card>)}
    {orig && JSON.stringify(orig.days) !== JSON.stringify(p.days) && <Btn className="w-full" onClick={() => setAsk('reset')}>Khôi phục bản gốc</Btn>}
    {!p.builtin && <Btn v="danger" className="w-full" onClick={() => setAsk('del')}><Trash2 size={18} />Xóa giáo án</Btn>}
    <Confirm open={ask === 'reset'} title="Khôi phục bản gốc?" body="Các thay đổi của bạn trong giáo án này sẽ mất. Lịch sử tập giữ nguyên." ok="Khôi phục" onClose={() => setAsk(null)} onOk={() => void db.programs.put(orig!)} />
    <Confirm open={ask === 'del'} danger title="Xóa giáo án?" body={`"${p.name}" sẽ bị xóa. Lịch sử tập giữ nguyên.`} ok="Xóa" onClose={() => setAsk(null)} onOk={async () => { nav('/giao-an', { replace: true }); await db.programs.delete(p.id); if (on) await patchSettings({ activeProgramId: null }) }} />
  </Page>
}
function Row({ it, linked, canLink, onEdit, onLink }: { it: ProgramItem; linked: boolean; canLink: boolean; onEdit: () => void; onLink: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: it.id }), { gym } = useStore(), ex = getEx(it.exerciseId)
  return <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={`relative bg-surface ${isDragging ? 'z-10 rounded-xl shadow-lg' : ''} ${it.supersetId ? 'border-l-4 border-accent' : ''}`}>
    <div className="flex items-center"><button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Kéo để đổi thứ tự ${ex.name}`} className="flex size-12 shrink-0 touch-none items-center justify-center text-ink2"><GripVertical /></button>
      <button type="button" onClick={onEdit} aria-label={`Sửa ${ex.name}`} className="min-h-14 min-w-0 flex-1 py-2 text-left"><span className="block font-medium">{ex.name}</span><span className="text-sm text-ink2">{it.sets} × {targetText(targetUnit(ex), it.repMin, it.repMax)}, nghỉ {secs(it.restSec)}{!available(ex, gym) && `. Thiếu dụng cụ ở "${gym.name}", app sẽ thay khi tập`}</span></button>
      {canLink && <IconBtn label={linked ? 'Tách superset với bài dưới' : 'Ghép superset với bài dưới'} aria-pressed={linked} onClick={onLink}>{linked ? <Unlink2 className="text-link" /> : <Link2 className="text-ink2" />}</IconBtn>}</div></li>
}
export function ProgramEditor() {
  const { id } = useParams(), { programs, settings } = useStore(), p = programs.find(x => x.id === id)
  const [di, setDi] = useState(0), [edit, setEdit] = useState<string | null>(null), [pick, setPick] = useState<'add' | 'swap' | null>(null), [del, setDel] = useState(false), [name, setName] = useState<string | null>(null), [desc, setDesc] = useState<string | null>(null), [dn, setDn] = useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  if (!p) return <Page title="Giáo án" back="/giao-an"><Empty title="Không tìm thấy giáo án này" /></Page>
  const up = (fn: (p: Program) => void) => db.programs.where('id').equals(p.id).modify(fn), k = Math.min(di, p.days.length - 1), d = p.days[k]
  const items = (fn: (a: ProgramItem[]) => ProgramItem[]) => up(x => { const t = x.days.find(y => y.id === d.id); if (t) t.items = tidy(fn(t.items)) }), it = d?.items.find(x => x.id === edit), one = (o: Partial<ProgramItem>) => items(a => a.map(x => (x.id === edit ? { ...x, ...o } : x)))
  const mk = (e: Exercise): ProgramItem => ({ id: uid(), exerciseId: e.id, ...defaultTarget(e, settings.goal), supersetId: null }), tu = it ? targetUnit(getEx(it.exerciseId)) : 'lần', step = tu === 'giây' ? 5 : tu === 'mét' ? 5 : 1
  const link = (i: number) => items(a => { const b = a.map(x => ({ ...x })), x = b[i], y = b[i + 1]; if (x.supersetId && x.supersetId === y.supersetId) { const old = x.supersetId, nid = uid(); for (let j = i + 1; j < b.length && b[j].supersetId === old; j++) b[j].supersetId = nid } else { const sid = x.supersetId ?? uid(), old = y.supersetId; x.supersetId = sid; y.supersetId = sid; if (old) b.forEach(z => { if (z.supersetId === old) z.supersetId = sid }) } return b })
  return <Page title="Chỉnh sửa giáo án" back={`/giao-an/${p.id}`}>
    <p className="text-sm text-ink2">Mọi thay đổi được lưu ngay.</p>
    <Card className="space-y-3"><Field label="Tên giáo án"><input className="field" value={name ?? p.name} maxLength={60} onChange={e => { setName(e.target.value); if (e.target.value.trim()) void up(x => { x.name = e.target.value.trim() }) }} onBlur={() => setName(null)} /></Field><Field label="Mô tả"><textarea className="field" rows={2} value={desc ?? p.desc} onChange={e => { setDesc(e.target.value); void up(x => { x.desc = e.target.value }) }} onBlur={() => setDesc(null)} /></Field></Card>
    <div className="scrollx">{p.days.map((x, i) => <Chip key={x.id} on={i === k} onClick={() => { setDi(i); setDn(null) }}>{x.name}</Chip>)}<Chip onClick={() => up(x => { x.days.push({ id: uid(), name: `Buổi ${x.days.length + 1}`, items: [] }) }).then(() => setDi(p.days.length))}>+ Thêm buổi</Chip></div>
    {d && <Card className="space-y-3"><Field label="Tên buổi"><input className="field" value={dn ?? d.name} maxLength={40} onChange={e => { setDn(e.target.value); if (e.target.value.trim()) void up(x => { const t = x.days.find(y => y.id === d.id); if (t) t.name = e.target.value.trim() }) }} onBlur={() => setDn(null)} /></Field>
      <div className="grid grid-cols-2 gap-2"><Btn disabled={k === 0} onClick={() => up(x => { x.days = arrayMove(x.days, k, k - 1) }).then(() => setDi(k - 1))}>Chuyển lên trước</Btn><Btn disabled={k === p.days.length - 1} onClick={() => up(x => { x.days = arrayMove(x.days, k, k + 1) }).then(() => setDi(k + 1))}>Chuyển ra sau</Btn><Btn onClick={() => up(x => { x.days.splice(k + 1, 0, cloneDay(d, `${d.name} (bản sao)`)) }).then(() => setDi(k + 1))}><Copy size={18} />Nhân bản buổi</Btn><Btn v="danger" disabled={p.days.length < 2} onClick={() => setDel(true)}><Trash2 size={18} />Xóa buổi</Btn></div>
      {d.items.length ? <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={e => { const { active, over } = e; if (over && active.id !== over.id) void items(a => arrayMove(a, a.findIndex(x => x.id === active.id), a.findIndex(x => x.id === over.id))) }}><SortableContext items={d.items.map(x => x.id)} strategy={verticalListSortingStrategy}><ul className="-mx-2 divide-y divide-line">{d.items.map((x, i) => { const n = d.items[i + 1]; return <Row key={x.id} it={x} canLink={!!n} linked={!!n && !!x.supersetId && x.supersetId === n.supersetId} onEdit={() => setEdit(x.id)} onLink={() => link(i)} /> })}</ul></SortableContext></DndContext> : <p className="text-ink2">Buổi này chưa có bài.</p>}
      <Btn v="primary" className="w-full" onClick={() => setPick('add')}><Plus size={18} />Thêm bài tập</Btn></Card>}
    <Sheet open={!!it && !pick} onClose={() => setEdit(null)} title={it ? getEx(it.exerciseId).name : ''}>{it && <><div className="grid grid-cols-2 gap-3"><Stepper label="Số hiệp" value={it.sets} step={1} min={1} max={20} onChange={v => one({ sets: Math.max(1, Math.round(v)) })} /><Stepper label="Nghỉ" unit="giây" value={it.restSec} step={15} max={900} onChange={v => one({ restSec: Math.round(v) })} /><Stepper label="Từ" unit={tu} value={it.repMin} step={step} min={1} max={7200} onChange={v => one({ repMin: Math.max(1, Math.round(v)), repMax: Math.max(it.repMax, Math.round(v)) })} /><Stepper label="Đến" unit={tu} value={it.repMax} step={step} min={1} max={7200} onChange={v => one({ repMax: Math.max(1, Math.round(v)), repMin: Math.min(it.repMin, Math.max(1, Math.round(v))) })} /></div>
      <div className="grid grid-cols-2 gap-3"><Btn onClick={() => setPick('swap')}>Đổi bài khác</Btn><Btn onClick={() => { void items(a => { const i = a.findIndex(x => x.id === it.id); return [...a.slice(0, i + 1), { ...it, id: uid(), supersetId: null }, ...a.slice(i + 1)] }); setEdit(null); toast('Đã nhân bản bài.') }}><Copy size={18} />Nhân bản</Btn></div><Btn v="danger" className="w-full" onClick={() => { const keep = d.items; void items(a => a.filter(x => x.id !== it.id)); setEdit(null); toast('Đã xóa bài.', { label: 'Hoàn tác', fn: () => void items(() => keep) }) }}><Trash2 size={18} />Xóa khỏi buổi</Btn></>}</Sheet>
    <Picker open={!!pick} onClose={() => setPick(null)} onPick={e => { if (pick === 'add') { void items(a => [...a, mk(e)]); toast(`Đã thêm ${e.name}.`) } else if (it) { const same = targetUnit(e) === tu, t = defaultTarget(e, settings.goal); void one({ exerciseId: e.id, ...(same ? {} : { repMin: t.repMin, repMax: t.repMax }) }) } }} />
    <Confirm open={del} danger title="Xóa buổi này?" body={d ? `"${d.name}" và ${d.items.length} bài trong đó sẽ bị xóa khỏi giáo án.` : ''} ok="Xóa buổi" onClose={() => setDel(false)} onOk={() => { void up(x => { x.days = x.days.filter(y => y.id !== d.id) }); setDi(Math.max(0, k - 1)) }} />
  </Page>
}
