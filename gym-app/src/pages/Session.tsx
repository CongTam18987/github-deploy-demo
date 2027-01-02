import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeftRight, BookOpen, Check, ChevronLeft, ChevronRight, Ellipsis, NotebookPen, Plus, Square, Timer, Trash2, Undo2 } from 'lucide-react'
import type { Exercise, ExNote, Program, SetType, WEntry, WSet, Workout } from '../types'
import { useStore } from '../lib/store'
import { db, mutateWorkout } from '../lib/db'
import { getEx, hasEx } from '../lib/data'
import { barWeight, buildEntry, calcPlates, defaultTarget, fromUnit, lastEntry, loadKind, recentEntries, loads, mkSet, setBest, setCredit, substitutes, suggestNext, targetUnit, toUnit, uid, warmupSets, weekSets, workoutSets, workoutVolume, type BestKey } from '../lib/logic'
import { boxingStats } from '../lib/boxing'
import { finishWorkout, openTimer } from '../lib/actions'
import { SET_TYPES, VGROUPS, type VGroup } from '../lib/labels'
import { boxText, clock, kgText, PRL, prText, secs, setText, targetText, vn } from '../lib/format'
import { unlockAudio, useNow, useWakeLock, vibrate } from '../lib/device'
import { Btn, Card, Confirm, Empty, Field, IconBtn, Page, Seg, Sheet, Stepper, toast } from '../components/ui'
import { ExRow, LevelTag, Picker } from '../components/shared'
import { Thumb } from '../components/PoseFigure'
import { Guide } from './Library'

const SECTION = { warmup: 'Khởi động', main: 'Bài chính', cooldown: 'Giãn cơ' } as const
/** Thanh đòn tiến độ: xong càng nhiều hiệp, bánh tạ lắp càng nhiều. */
function Barbell({ done, total }: { done: number; total: number }) {
  const n = 5, on = total ? Math.floor((done / total) * n + 1e-6) : 0, h = [26, 26, 22, 18, 14]
  const plates = (s: 1 | -1) => h.map((v, i) => <rect key={i} x={s > 0 ? 226 + i * 11 : 65 - i * 11} y={16 - v / 2} width="9" height={v} rx="2" fill={i < on ? 'var(--accent)' : 'none'} stroke={i < on ? 'var(--accent)' : 'var(--edge)'} strokeWidth="1.5" />)
  return <div className="flex items-center gap-3"><svg viewBox="0 0 300 32" className="h-8 min-w-0 flex-1" role="img" aria-label={`Đã xong ${done} trên ${total} hiệp`}><rect x="4" y="14" width="292" height="4" rx="2" fill="var(--edge)" /><rect x="76" y="14" width={148 * (total ? done / total : 0)} height="4" fill="var(--accent)" />{plates(1)}{plates(-1)}</svg><span className="num text-lg">{done}/{total}</span></div>
}
function Stopwatch({ onStop }: { onStop: (s: number) => void }) {
  const [t0, setT0] = useState<number | null>(null), now = useNow(250, t0 !== null)
  return <Btn className="w-full" v={t0 ? 'primary' : 'secondary'} onClick={() => { if (t0) { onStop(Math.max(1, Math.round((Date.now() - t0) / 1000))); setT0(null) } else setT0(Date.now()) }}>{t0 ? <><Square size={18} />Dừng ở {clock(now - t0)}</> : <><Timer size={20} />Bấm giờ</>}</Btn>
}
function RestBar({ w, bump }: { w: Workout; bump: (ms: number | null) => void }) {
  const now = useNow(250, !!w.restEndsAt); if (!w.restEndsAt) return null
  const left = w.restEndsAt - now, over = left <= 0
  return <div className={`relative mb-2 overflow-hidden rounded-xl ${over ? 'bg-goodbg' : 'bg-surface2'}`} role="timer"><div className="absolute inset-y-0 left-0 bg-accent/35" style={{ width: `${over ? 0 : Math.min(100, (left / w.restTotal) * 100)}%` }} /><div className="relative flex items-center gap-1 pl-4"><span className="flex-1 text-sm font-medium">{over ? 'Hết giờ nghỉ, tập tiếp' : 'Nghỉ'}<span className="num ml-2 text-3xl">{over ? '' : clock(left + 999)}</span></span>{!over && <Btn v="ghost" className="!text-ink" onClick={() => bump(15000)}>+15 giây</Btn>}<Btn v="ghost" className="!text-ink" onClick={() => bump(null)}>{over ? 'Đóng' : 'Bỏ qua'}</Btn></div></div>
}
function NoteSheet({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }) {
  const [n, setN] = useState<ExNote>({ exerciseId: id, text: '', seat: '', machine: '', updatedAt: 0 })
  useEffect(() => { if (open) void db.notes.get(id).then(x => setN(x ?? { exerciseId: id, text: '', seat: '', machine: '', updatedAt: 0 })) }, [id, open])
  return <Sheet open={open} onClose={onClose} title={`Ghi chú: ${getEx(id).name}`}><Field label="Nấc ghế"><input className="field" value={n.seat} onChange={e => setN({ ...n, seat: e.target.value })} placeholder="Ví dụ: nấc 4, lưng ghế nấc 2" /></Field><Field label="Cài đặt máy"><input className="field" value={n.machine} onChange={e => setN({ ...n, machine: e.target.value })} placeholder="Ví dụ: ròng rọc lỗ 7, tay cầm V" /></Field><Field label="Ghi chú khác"><textarea className="field" rows={3} value={n.text} onChange={e => setN({ ...n, text: e.target.value })} /></Field><p className="text-sm text-ink2">Lần sau mở bài này, ghi chú tự hiện lại.</p><Btn v="primary" className="w-full" onClick={async () => { if (n.text.trim() || n.seat.trim() || n.machine.trim()) await db.notes.put({ ...n, updatedAt: Date.now() }); else await db.notes.delete(id); toast('Đã lưu ghi chú.'); onClose() }}>Lưu ghi chú</Btn></Sheet>
}
/** Các trường của một hiệp, dùng khi tập và khi sửa lịch sử */
export function SetEditor({ ex, s, on, step }: { ex: Exercise; s: WSet; on: (p: Partial<WSet>) => void; step?: number }) {
  const { settings: { unit }, gym } = useStore(), tu = targetUnit(ex), cardio = ex.log === 'distance' && tu === 'giây'
  const kgV = toUnit(s.kg ?? 0, unit), list = useMemo(() => loads(ex, gym, unit, Math.max(20, kgV)), [ex, gym, unit, kgV > 200 ? Math.round(kgV / 50) : 0])
  const stepKg = (v: number) => { // nút +/- nhảy tới mức tạ có thật trong phòng gym; gõ tay thì giữ nguyên
    const d = v - kgV; if (Math.abs(Math.abs(d) - (step ?? 2.5)) > 1e-6) return on({ kg: fromUnit(v, unit) })
    const to = d > 0 ? list.find(l => l > kgV + 1e-6) : [...list].reverse().find(l => l < kgV - 1e-6)
    on({ kg: fromUnit(to ?? (d > 0 ? v : 0), unit) })
  }
  return <div className="space-y-3"><div className={`grid gap-3 ${ex.log === 'time' || ex.log === 'reps' ? '' : 'grid-cols-1 min-[360px]:grid-cols-2 !gap-2'}`}>
    {(ex.log === 'weight_reps' || ex.loadedCarry) && <Stepper label={ex.assisted ? 'Hỗ trợ' : 'Tạ'} unit={unit} value={kgV} step={step ?? 2.5} onChange={stepKg} max={2000} />}
    {(ex.log === 'weight_reps' || ex.log === 'reps') && <Stepper label="Số lần" value={s.reps ?? 0} step={1} max={500} onChange={v => on({ reps: v })} />}
    {cardio && <Stepper label="Phút" value={Math.round(((s.sec ?? 0) / 60) * 100) / 100} step={1} max={600} onChange={v => on({ sec: Math.round(v * 60) })} />}
    {cardio && <Stepper label="Quãng đường" unit="km" value={Math.round(((s.meters ?? 0) / 1000) * 100) / 100} step={0.1} max={500} onChange={v => on({ meters: v ? Math.round(v * 1000) : null })} />}
    {ex.log === 'distance' && !cardio && <Stepper label="Quãng đường" unit="m" value={s.meters ?? 0} step={5} max={5000} onChange={v => on({ meters: v })} />}
    {ex.log === 'time' && <Stepper label="Thời gian" unit="giây" value={s.sec ?? 0} step={5} max={7200} onChange={v => on({ sec: Math.round(v) })} />}</div>
    {!['mobility', 'stretch', 'boxing'].includes(ex.type) && <><Seg label="Loại hiệp" value={s.type} onChange={v => on({ type: v as SetType })} options={Object.entries(SET_TYPES).map(([k, v]) => [k as SetType, v.label])} />
      <label className="flex items-center justify-between gap-3"><span><span className="block font-medium">RPE</span><span className="text-sm text-ink2">Độ gắng sức, không bắt buộc</span></span><select className="field !w-44" aria-label="RPE" value={s.rpe ?? ''} onChange={e => on({ rpe: e.target.value ? +e.target.value : null })}><option value="">Không ghi</option>{[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(r => <option key={r} value={r}>{vn(r)}: {r === 10 ? 'hết sức' : `còn ~${vn(10 - r)} lần`}</option>)}</select></label></>}
  </div>
}
export default function Session() {
  const { active: w, settings, ctx, history, prs, programs, gym } = useStore(), nav = useNavigate(), unit = settings.unit
  const [cur, setCur] = useState<string | null>(null), [sel, setSel] = useState<string | null>(null), [sheet, setSheet] = useState<'swap' | 'guide' | 'note' | 'more' | 'add' | 'end' | 'pickSwap' | 'cancel' | 'list' | null>(null)
  useEffect(() => { document.title = `${w?.name ?? 'Tập luyện'} · Sổ Tập` }, [w?.name])
  const now = useNow(1000, !!w); useWakeLock(!!w && settings.wakeLock)
  const e = w ? w.entries.find(x => x.id === cur) ?? w.entries.find(x => x.sets.some(s => !s.done)) ?? w.entries[w.entries.length - 1] : undefined
  const note = useLiveQuery(() => (e ? db.notes.get(e.exerciseId) : undefined), [e?.exerciseId]), prev = useMemo(() => (e ? lastEntry(history, e.exerciseId) : null), [history, e?.exerciseId])
  const week = useMemo(() => weekSets(w ? [...history, w] : history), [history, w])
  if (!w) return <Page title="Tập luyện" back="/"><Empty title="Chưa có buổi tập nào đang mở"><Link className="inline-flex min-h-12 items-center font-semibold text-link underline" to="/">Về Hôm nay để bắt đầu</Link></Empty></Page>
  const all = w.entries.flatMap(x => x.sets), done = all.filter(s => s.done).length, i = e ? w.entries.indexOf(e) : -1, ex = e ? getEx(e.exerciseId) : null
  const s = e ? e.sets.find(x => x.id === sel) ?? e.sets.find(x => !x.done) ?? null : null
  const mut = (fn: (w: Workout) => void) => mutateWorkout(w.id, fn), mutE = (fn: (e: WEntry, w: Workout) => void) => mut(x => { const t = x.entries.find(y => y.id === e!.id); if (t) fn(t, x) })
  const open = (id: string) => { setCur(id); setSel(null); window.scrollTo(0, 0) }
  const edit = (p: Partial<WSet>) => mutE(t => { const k = t.sets.findIndex(x => x.id === s!.id), a = t.sets[k]; if (!a) return
    // Sửa tạ hoặc số lần thì các hiệp sau cùng loại, chưa tập, cũng đổi theo
    if (!a.done) for (const b of t.sets.slice(k + 1)) if (!b.done && b.type === a.type) for (const f of ['kg', 'reps', 'sec', 'meters'] as const) if (f in p && b[f] === a[f]) b[f] = p[f] as number
    Object.assign(a, p) })
  const group = e?.supersetId ? w.entries.filter(x => x.supersetId === e.supersetId) : []
  const confirm = async () => {
    if (!e || !s || !ex) return
    const main = ex.log === 'weight_reps' || ex.log === 'reps' ? s.reps : ex.log === 'time' ? s.sec : s.meters || s.sec
    if (!main) return toast(ex.log === 'weight_reps' || ex.log === 'reps' ? 'Nhập số lần trước khi xác nhận.' : 'Nhập thời gian hoặc quãng đường trước khi xác nhận.')
    unlockAudio(); if (settings.vibrate) vibrate(30)
    const fin = { ...s, done: true, doneAt: Date.now() }, sets = e.sets.map(x => (x.id === s.id ? fin : x)), cnt = (x: WEntry) => (x.id === e.id ? sets : x.sets).filter(y => y.done).length, left = (x: WEntry) => (x.id === e.id ? sets : x.sets).some(y => !y.done)
    const mate = group.length > 1 ? [...group.slice(group.indexOf(e) + 1), ...group.slice(0, group.indexOf(e))].filter(left).sort((a, b) => cnt(a) - cnt(b))[0] : undefined
    const roundOpen = !!mate && mate.id !== e.id && cnt(mate) < cnt(e), any = w.entries.some(left), rest = e.section === 'main' && any && !roundOpen ? e.restSec * 1000 : 0
    await mutE((t, x) => { const a = t.sets.find(y => y.id === s.id); if (a) Object.assign(a, { done: true, doneAt: fin.doneAt }); x.restEndsAt = rest ? Date.now() + rest : null; x.restTotal = rest })
    setSel(null)
    // superset: sang bài ít hiệp xong nhất, bằng nhau thì về bài đầu vòng
    const nextInGroup = group.length > 1 ? group.filter(left).sort((a, b) => cnt(a) - cnt(b))[0] : undefined
    if (nextInGroup) setCur(nextInGroup.id)
    else if (!left(e)) { const nx = [...w.entries.slice(i + 1), ...w.entries.slice(0, i)].find(left); setCur(nx ? nx.id : e.id); if (nx) window.scrollTo(0, 0) } else setCur(e.id)
    if (e.section === 'main') {
      const old = prs.best.get(ex.id), before = w.entries.filter(x => x.exerciseId === ex.id && x.section === 'main').flatMap(x => x.sets).filter(x => x.done && x.id !== s.id), b = setBest(ex, fin)
      const hit = (Object.keys(b) as BestKey[]).find(k => old && (b[k] ?? 0) > Math.max(old[k]?.value ?? 0, ...before.map(x => setBest(ex, x)[k] ?? 0)) + 1e-6)
      if (hit) toast(`Kỷ lục mới, ${PRL[hit].toLowerCase()}: ${prText(hit, b[hit]!, unit)}`)
    }
  }
  const swap = async (to: Exercise) => {
    if (!e || !ex) return
    const nid = uid()
    await mutE((t, x) => {
      const doneS = t.sets.filter(y => y.done), n = Math.max(1, t.sets.filter(y => !y.done && y.type !== 'warmup').length), same = targetUnit(ex) === targetUnit(to), d = same ? t : { ...t, ...defaultTarget(to, settings.goal) }
      const ne: WEntry = { ...buildEntry(to, { sets: n, repMin: d.repMin, repMax: d.repMax, restSec: t.restSec, supersetId: t.supersetId, itemId: t.itemId, section: t.section }, { ...ctx, deload: false }), id: nid, replacedFrom: t.replacedFrom ?? t.exerciseId }
      if (ne.replacedFrom === to.id) delete ne.replacedFrom
      const k = x.entries.indexOf(t); if (doneS.length) { t.sets = doneS; x.entries.splice(k + 1, 0, ne) } else x.entries[k] = ne
    })
    setSheet(null); open(nid); toast(`Đã đổi sang ${to.name}, chỉ hôm nay.`)
  }
  const prog = programs.find(p => p.id === w.programId), item = e?.itemId ? prog?.days.flatMap(d => d.items).find(x => x.id === e.itemId) : undefined, canPersist = !!(e?.replacedFrom && item && item.exerciseId !== e.exerciseId)
  const persist = async () => { await db.programs.where('id').equals(prog!.id).modify((p: Program) => { for (const d of p.days) for (const it of d.items) if (it.id === e!.itemId) Object.assign(it, { exerciseId: e!.exerciseId, repMin: e!.repMin, repMax: e!.repMax }) }); await mutE(t => { delete t.replacedFrom }); toast('Đã đổi luôn trong giáo án.') }
  const sug = prev && e?.section === 'main' && !w.deload ? suggestNext(recentEntries(history, ex!.id), gym, unit) : null, todo = e?.sets.filter(x => !x.done && x.type === 'normal') ?? [], sugOn = !!sug && todo.length > 0 && (sug.kind === 'harder' || todo.some(x => (sug.kg != null && Math.abs((x.kg ?? 0) - sug.kg) > 0.01) || (sug.reps != null && x.reps !== sug.reps) || (sug.sec != null && x.sec !== sug.sec)))
  const sugNum = sug && sug.kind !== 'harder' ? [sug.kg != null && kgText(sug.kg, unit), sug.reps != null && `${sug.reps} lần`, sug.sec != null && secs(sug.sec)].filter(Boolean).join(' × ') : ''
  const apply = async () => { if (!sug) return; if (sug.kind === 'harder') return swap(getEx(sug.exerciseId!)); await mutE(t => { t.sets.forEach(x => { if (x.done || x.type !== 'normal') return; if (sug.kg != null) x.kg = sug.kg; if (sug.reps) x.reps = sug.reps; if (sug.sec) x.sec = sug.sec }); if (sug.reps) t.repMax = Math.max(t.repMax, sug.reps); if (sug.sec) t.repMax = Math.max(t.repMax, sug.sec) }) }
  const warm = ex && e && ex.log === 'weight_reps' && !ex.assisted && e.section === 'main' && !e.sets.some(x => x.type === 'warmup' || x.done) ? warmupSets(ex, gym, unit, e.sets[0]?.kg ?? 0) : []
  const finish = () => finishWorkout(w.id, nav), box = boxingStats([w])
  const timer = () => { unlockAudio(); void mut(x => { x.restEndsAt = null }).then(() => openTimer(e!.id, nav)) }
  const gv = ex ? (Object.entries(setCredit(ex)).find(([, c]) => c === 1)?.[0] as VGroup | undefined) : undefined, subs = ex && sheet === 'swap' ? substitutes(ex, gym, w.entries.map(x => x.exerciseId), 4, { level: settings.level }) : []
  const bar = ex && s && ex.log === 'weight_reps' && loadKind(ex) === 'barbell' ? calcPlates(toUnit(s.kg ?? 0, unit), toUnit(barWeight(ex, gym), unit), gym.plates.map(p => Math.round(toUnit(p, unit) * 4) / 4)) : null
  // Kết quả lần trước của đúng hiệp đó, hiện ngay cạnh ô nhập
  const prevSets = prev?.entry.sets.filter(x => x.done && x.type !== 'warmup') ?? [], before = (x: WSet) => (e!.section === 'main' && x.type !== 'warmup' ? prevSets[e!.sets.filter(y => y.type !== 'warmup').indexOf(x)] : undefined)
  let wi = 0, ni = 0
  return <main className="mx-auto w-full max-w-2xl px-4 pb-60 pt-[env(safe-area-inset-top)]">
    <header className="sticky top-0 z-20 -mx-4 bg-bg px-4 pb-2 pt-1"><div className="flex items-center gap-1"><IconBtn label="Về Hôm nay, buổi tập vẫn được giữ" className="-ml-3" onClick={() => nav('/')}><ChevronLeft /></IconBtn><div className="min-w-0 flex-1"><h1 className="truncate font-bold leading-tight">{w.name}{w.deload ? ' (giảm tải)' : ''}</h1><span className="num text-lg text-ink2">{clock(now - w.startedAt)}</span></div><Btn onClick={() => setSheet('end')}>Kết thúc</Btn></div><Barbell done={done} total={all.length} /></header>
    {!e || !ex ? <Empty title="Buổi tập đang trống"><Btn v="primary" className="mt-2" onClick={() => setSheet('add')}><Plus />Thêm bài tập</Btn></Empty> : <div className="space-y-4">
      <div className="flex items-center justify-between"><IconBtn label="Bài trước" disabled={i <= 0} onClick={() => open(w.entries[i - 1].id)}><ChevronLeft /></IconBtn><Btn v="ghost" onClick={() => setSheet('list')}>{SECTION[e.section]}, bài {i + 1}/{w.entries.length}</Btn><IconBtn label="Bài sau" disabled={i >= w.entries.length - 1} onClick={() => open(w.entries[i + 1].id)}><ChevronRight /></IconBtn></div>
      <Card className="space-y-3">
        <div className="flex items-center gap-3"><button type="button" aria-label={`Xem hướng dẫn ${ex.name}`} onClick={() => setSheet('guide')}><Thumb ex={ex} /></button><div className="min-w-0"><h2 className="text-xl font-bold leading-tight">{ex.name}</h2><p className="text-sm text-ink2">{e.sets.filter(x => x.type !== 'warmup').length} hiệp × {targetText(targetUnit(ex), e.repMin, e.repMax)}{e.restSec > 0 && `, nghỉ ${secs(e.restSec)}`}</p></div></div>
        <div className="grid grid-cols-4 gap-2">{([['swap', 'Thay bài', ArrowLeftRight], ['guide', 'Hướng dẫn', BookOpen], ['note', 'Ghi chú', NotebookPen], ['more', 'Khác', Ellipsis]] as const).map(([k, t, I]) => <button key={k} type="button" onClick={() => setSheet(k)} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl bg-surface2 text-[13px] font-medium active:opacity-70"><I size={20} />{t}</button>)}</div>
        {note && <div className="rounded-xl bg-surface2 p-3 text-sm">{note.seat && <p><b>Ghế:</b> {note.seat}</p>}{note.machine && <p><b>Máy:</b> {note.machine}</p>}{note.text && <p className="whitespace-pre-wrap">{note.text}</p>}</div>}
        {e.replacedFrom && <div className="rounded-xl bg-surface2 p-3 text-sm"><p>Thay cho {getEx(e.replacedFrom).name}, chỉ hôm nay.</p>{canPersist && <Btn className="mt-2 w-full !bg-surface" onClick={persist}>Đổi luôn trong giáo án</Btn>}</div>}
        {group.length > 1 && <p className="text-sm"><b>Superset:</b> {group.map(x => getEx(x.exerciseId).name).join(' + ')}. Nghỉ sau khi xong cả vòng.</p>}
        {ex.bail && <details className="rounded-xl bg-badbg px-3 text-sm text-bad"><summary className="flex min-h-12 cursor-pointer items-center font-semibold">{ex.equipment.includes('power_rack') ? 'Đặt thanh an toàn và cách thoát tạ' : 'Cách thoát tạ an toàn'}</summary><p className="pb-3">{ex.bail}</p></details>}
        {prev && e.section === 'main' && <div className="rounded-xl bg-surface2 p-3 text-sm"><div className="grid grid-cols-2 gap-3"><div><p className="text-ink2">Lần trước{prev.workout.deload && ' (giảm tải)'}</p><p className="num text-lg leading-tight">{prevSets.map((x, k) => <span key={k}><span className="whitespace-nowrap">{setText(ex, x, unit)}{k < prevSets.length - 1 && ','}</span> </span>)}</p></div>{sug && <div><p className="text-ink2">Gợi ý hôm nay</p><p className={`num text-lg leading-tight ${sug.kind === 'hold' || sug.kind === 'down' ? '' : 'text-good'}`}>{sugNum || getEx(sug.exerciseId!).name}</p></div>}</div>
          {sug && <div className="mt-2 flex items-center justify-between gap-3"><span>{sug.text}</span>{sugOn && <Btn className="shrink-0 !bg-surface" onClick={apply}>Áp dụng</Btn>}</div>}</div>}
        {!prev && e.section === 'main' && ex.log === 'weight_reps' && <p className="text-sm text-ink2">Lần đầu ghi bài này. Mức tạ dưới đây chỉ là điểm khởi đầu, hãy chỉnh sao cho cuối hiệp vẫn còn sức làm thêm 2–3 lần.</p>}
        {warm.length > 0 && <Btn className="w-full" onClick={() => mutE(t => { t.sets.unshift(...warm.map(x => mkSet({ type: 'warmup', kg: x.kg, reps: x.reps }))) })}><Plus size={18} />Thêm {warm.length} hiệp khởi động</Btn>}
        <ol className="space-y-2">{e.sets.map(x => { const n = x.type === 'warmup' ? `K${++wi}` : String(++ni), on = s?.id === x.id; return <li key={x.id} className={`rounded-xl ${on ? '-mx-2 border-2 border-accent p-2' : 'bg-surface2'}`}>
          {on ? <><div className="mb-2 flex items-center justify-between"><b>Hiệp {n}{x.type !== 'normal' && `, ${SET_TYPES[x.type].label.toLowerCase()}`}</b>{x.done ? <span className="text-sm text-good">Đã xong, đang sửa</span> : before(x) && <span className="text-sm text-ink2">Lần trước <b className="num text-base text-ink">{setText(ex, before(x)!, unit)}</b></span>}</div><SetEditor ex={ex} s={x} on={edit} />{ex.type === 'boxing' && !x.done && <Btn v="primary" className="mt-3 w-full" onClick={timer}><Timer size={20} />Mở đồng hồ hiệp</Btn>}{ex.log === 'time' && ex.type !== 'boxing' && !x.done && <div className="mt-3"><Stopwatch onStop={v => edit({ sec: v })} /></div>}
            {bar && <p className="mt-3 text-sm text-ink2">{bar.perSide.length ? `Mỗi bên lắp: ${bar.perSide.map(p => vn(p, 2)).join(' + ')} ${unit}` : 'Chỉ dùng thanh đòn'}{!bar.exact && ` (được ${vn(bar.total, 2)} ${unit}, không khớp mức đã nhập)`}</p>}
            <div className="mt-2 grid grid-cols-2 gap-2">{x.done ? <Btn onClick={() => edit({ done: false })}><Undo2 size={18} />Chưa xong</Btn> : <span />}<Btn v="ghost" className="!text-bad" disabled={e.sets.length < 2} onClick={() => { setSel(null); void mutE(t => { t.sets = t.sets.filter(y => y.id !== x.id) }) }}><Trash2 size={18} />Xóa hiệp</Btn></div></>
            : <button type="button" onClick={() => setSel(x.id)} className="flex min-h-12 w-full items-center gap-3 px-3 text-left"><span className="num w-8 text-lg text-ink2">{n}</span><span className="num flex-1 text-xl">{setText(ex, x, unit)}{!x.done && before(x) && <span className="block text-sm font-normal text-ink2">trước {setText(ex, before(x)!, unit)}</span>}</span>{x.type !== 'normal' && x.type !== 'warmup' && <span className="text-sm">{SET_TYPES[x.type].label}</span>}{x.rpe && <span className="text-sm text-ink2">RPE {vn(x.rpe)}</span>}{x.done ? <span className="flex size-7 items-center justify-center rounded-full bg-good text-surface"><Check size={18} /><span className="sr-only">đã xong</span></span> : <span className="size-7 rounded-full border-2 border-edge" />}</button>}</li> })}</ol>
        <Btn className="w-full" onClick={() => mutE(t => { const l = t.sets[t.sets.length - 1]; t.sets.push(mkSet({ ...l, id: uid(), done: false, doneAt: undefined, rpe: null, type: l?.type === 'warmup' ? 'normal' : l?.type ?? 'normal' })) })}><Plus size={18} />Thêm hiệp</Btn>
        {gv && e.section === 'main' && <p className="flex items-center justify-between text-sm"><span>{VGROUPS[gv]} tuần này: <b>{vn(week[gv])} hiệp</b></span><LevelTag v={gv} n={week[gv]} /></p>}
      </Card>
      <Btn v="ghost" className="w-full" onClick={() => setSheet('add')}><Plus size={18} />Thêm bài vào buổi này</Btn>
    </div>}
    {e && ex && <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-nav pl-[calc(1rem+100vw-100%)] pr-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2"><div className="mx-auto max-w-2xl"><RestBar w={w} bump={ms => mut(x => { if (ms == null) x.restEndsAt = null; else if (x.restEndsAt) { x.restEndsAt += ms; x.restTotal += ms } })} />
      {s?.done ? <Btn v="primary" className="w-full !min-h-16 text-lg" onClick={() => setSel(null)}>Xong chỉnh sửa</Btn> : s ? <Btn v="primary" className="w-full !min-h-16 text-lg" onClick={confirm}><Check />Xong hiệp: {setText(ex, s, unit)}</Btn> : done === all.length ? <Btn v="primary" className="w-full !min-h-16 text-lg" onClick={() => setSheet('end')}>Hoàn thành buổi tập</Btn> : <Btn v="primary" className="w-full !min-h-16 text-lg" onClick={() => { const nx = w.entries.find(x => x.sets.some(y => !y.done)); if (nx) open(nx.id) }}>Sang bài còn dang dở</Btn>}</div></div>}
    {ex && e && <>
      <Sheet open={sheet === 'swap'} onClose={() => setSheet(null)} title="Thay bài, chỉ hôm nay"><p className="text-sm text-ink2">Cùng nhóm cơ, tập được ở "{gym.name}". Hiệp đã xong được giữ lại.</p>{subs.length ? <div className="divide-y divide-line">{subs.map(x => <ExRow key={x.id} ex={x} onClick={() => swap(x)} />)}</div> : <Empty title="Không có bài thay thế phù hợp">Chọn từ thư viện hoặc kiểm tra dụng cụ của phòng gym.</Empty>}<Btn className="w-full" onClick={() => setSheet('pickSwap')}>Chọn bài khác trong thư viện</Btn></Sheet>
      <Sheet open={sheet === 'guide'} onClose={() => setSheet(null)} title={ex.name}><div className="-mx-4 space-y-4 bg-bg px-4 py-4"><Guide e={ex} /></div></Sheet>
      <NoteSheet id={ex.id} open={sheet === 'note'} onClose={() => setSheet(null)} />
      <Sheet open={sheet === 'more'} onClose={() => setSheet(null)} title={ex.name}>
        <Stepper label="Nghỉ giữa hiệp" unit="giây" value={e.restSec} step={15} max={900} onChange={v => mutE(t => { t.restSec = Math.round(v) })} />
        <div className="grid grid-cols-2 gap-3"><Btn disabled={i <= 0} onClick={() => mut(x => { const k = x.entries.findIndex(y => y.id === e.id); if (k > 0) x.entries.splice(k - 1, 0, x.entries.splice(k, 1)[0]) }).then(() => setCur(e.id))}>Đưa lên trước</Btn><Btn disabled={i >= w.entries.length - 1} onClick={() => mut(x => { const k = x.entries.findIndex(y => y.id === e.id); if (k >= 0) x.entries.splice(k + 1, 0, x.entries.splice(k, 1)[0]) }).then(() => setCur(e.id))}>Đưa ra sau</Btn></div>
        {e.supersetId ? <Btn className="w-full" onClick={() => mut(x => { const id = e.supersetId, m = x.entries.filter(y => y.supersetId === id); m.forEach(y => { if (y.id === e.id || m.length <= 2) y.supersetId = null }) })}>Tách khỏi superset</Btn> : <Btn className="w-full" disabled={w.entries[i + 1]?.section !== e.section} onClick={() => mut(x => { const k = x.entries.findIndex(y => y.id === e.id), b = x.entries[k + 1]; if (!b) return; const id = b.supersetId ?? uid(); b.supersetId = id; x.entries[k].supersetId = id })}>Ghép superset với bài kế tiếp</Btn>}
        {hasEx(ex.id) && <Link to={`/bai-tap/${ex.id}`} className="flex min-h-12 items-center justify-center rounded-xl bg-surface2 font-medium">Mở trang bài tập và lịch sử</Link>}
        <Btn v="danger" className="w-full" onClick={() => { setSheet(null); setCur(w.entries[i + 1]?.id ?? w.entries[i - 1]?.id ?? null); const keep = structuredClone(e), at = i; void mut(x => { x.entries = x.entries.filter(y => y.id !== e.id) }); toast('Đã bỏ bài khỏi buổi này.', { label: 'Hoàn tác', fn: () => void mut(x => { x.entries.splice(at, 0, keep) }) }) }}><Trash2 size={18} />Bỏ bài khỏi buổi này</Btn>
      </Sheet></>}
    <Sheet open={sheet === 'list'} onClose={() => setSheet(null)} title="Các bài trong buổi"><div className="divide-y divide-line">{w.entries.map(x => { const d = x.sets.filter(y => y.done).length; return <ExRow key={x.id} ex={getEx(x.exerciseId)} sub={`${SECTION[x.section]}, xong ${d}/${x.sets.length} hiệp${x.supersetId ? ', superset' : ''}`} onClick={() => { setSheet(null); open(x.id) }} right={d === x.sets.length ? <Check className="text-good" /> : undefined} /> })}</div></Sheet>
    <Picker open={sheet === 'add'} onClose={() => setSheet(null)} title="Thêm bài vào buổi" onPick={x => { const ne = buildEntry(x, { ...defaultTarget(x, settings.goal), section: x.type === 'mobility' ? 'warmup' : x.type === 'stretch' ? 'cooldown' : 'main' }, ctx); void mut(y => { y.entries.push(ne) }).then(() => open(ne.id)) }} />
    <Picker open={sheet === 'pickSwap'} onClose={() => setSheet(null)} title="Thay bằng bài khác" onPick={x => void swap(x)} />
    <Sheet open={sheet === 'end'} onClose={() => setSheet(null)} title="Kết thúc buổi tập?">{done ? <><p>Đã xong {done}/{all.length} hiệp, {box.rounds > 0 ? `gồm ${boxText(box)}` : `${workoutSets(w)} hiệp tính vào thống kê`}, khối lượng tạ {kgText(workoutVolume(w), unit, 0)}.{done < all.length && ' Các hiệp chưa xong sẽ không được lưu.'}</p><Btn v="primary" className="w-full !min-h-14" onClick={finish}>Lưu buổi tập</Btn></> : <p>Chưa có hiệp nào được xác nhận nên chưa có gì để lưu.</p>}<Btn className="w-full" onClick={() => setSheet(null)}>Tập tiếp</Btn><Btn v="ghost" className="w-full !text-bad" onClick={() => setSheet('cancel')}>Hủy buổi tập</Btn></Sheet>
    <Confirm open={sheet === 'cancel'} danger title="Hủy buổi tập này?" body={`Xóa ${done} hiệp đã ghi trong buổi này. Không khôi phục được.`} ok="Hủy buổi" onClose={() => setSheet(null)} onOk={() => { void db.workouts.delete(w.id).then(() => nav('/', { replace: true })) }} />
  </main>
}
