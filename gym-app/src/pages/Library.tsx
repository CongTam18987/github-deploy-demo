import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react'
import type { Exercise, Muscle } from '../types'
import { useStore } from '../lib/store'
import { db } from '../lib/db'
import { allExercises, available, EQ, EQUIPMENT, getEx, hasEx, isBuiltin, search } from '../lib/data'
import { DIFF, GOALS, GROUPS, LOGS, MUSCLES, PATTERNS, TYPES } from '../lib/labels'
import { blankExercise } from '../lib/backup'
import { byTime, defaultTarget, mainSets, setBest, toUnit, type BestKey } from '../lib/logic'
import { date, PRL, prText, setText } from '../lib/format'
import { Btn, Card, Chip, Confirm, Empty, Field, H2, Page, Seg, Tag, Toggle, toast } from '../components/ui'
import { EQ_CATS, ExRow, FavBtn, Safety, SearchBox } from '../components/shared'
import { BodyMap } from '../components/BodyMap'
import { Illustration } from '../components/PoseFigure'
import { Chart } from '../components/Charts'

const Sel = ({ label, value, onChange, opts }: { label: string; value: string; onChange: (v: string) => void; opts: [string, string][] }) => <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={`field ${value ? '!border-2 !border-ink font-semibold' : ''}`}><option value="">{label}</option>{opts.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
const FILTERS = ['nhom', 'cochinh', 'dc', 'kho', 'loai', 'yt', 'tu', 'duoc', 'q']
export function Library() {
  const { gym, favs, customCount } = useStore(), [sp, setSp] = useSearchParams(), [n, setN] = useState(40)
  const g = (k: string) => sp.get(k) ?? '', set = (k: string, v: string) => { setN(40); setSp(p => { const x = new URLSearchParams(p); if (v) x.set(k, v); else x.delete(k); return x }, { replace: true }) }
  const tab = (g('tab') || 'list') as 'list' | 'body' | 'equip', m = g('co') as Muscle
  const list = useMemo(() => search(allExercises().filter(e => (!g('nhom') || e.group === g('nhom')) && (!g('cochinh') || e.primary.includes(g('cochinh') as Muscle)) && (!g('dc') || e.equipment.includes(g('dc'))) && (!g('kho') || e.difficulty === +g('kho')) && (!g('loai') || e.type === g('loai')) && (!g('yt') || favs.has(e.id)) && (!g('tu') || e.custom) && (!g('duoc') || available(e, gym))), g('q')), [sp, favs, gym, customCount])
  const byM = useMemo(() => (m ? [...allExercises().filter(e => e.primary.includes(m)), ...allExercises().filter(e => e.secondary.includes(m) && !e.primary.includes(m))] : []), [m, customCount])
  return <Page title="Bài tập" right={<Link to="/bai-tap/tao" className="flex min-h-12 items-center gap-1 px-2 font-semibold text-link"><Plus size={20} />Tạo bài</Link>}>
    <Seg label="Cách xem" value={tab} onChange={v => set('tab', v === 'list' ? '' : v)} options={[['list', 'Danh sách'], ['body', 'Bản đồ cơ'], ['equip', 'Dụng cụ']]} />
    {tab === 'list' && <><SearchBox value={g('q')} onChange={v => set('q', v)} />
      <div className="grid grid-cols-2 gap-2"><Sel label="Nhóm bài" value={g('nhom')} onChange={v => set('nhom', v)} opts={Object.entries(GROUPS)} /><Sel label="Cơ chính" value={g('cochinh')} onChange={v => set('cochinh', v)} opts={Object.entries(MUSCLES)} /><Sel label="Dụng cụ" value={g('dc')} onChange={v => set('dc', v)} opts={EQUIPMENT.map(e => [e.id, e.name])} /><Sel label="Độ khó" value={g('kho')} onChange={v => set('kho', v)} opts={Object.entries(DIFF)} /></div><Sel label="Loại bài" value={g('loai')} onChange={v => set('loai', v)} opts={Object.entries(TYPES)} />
      <div className="scrollx">{([['yt', 'Yêu thích'], ['duoc', 'Tập được ở phòng này'], ['tu', 'Bài tự tạo']] as const).map(([k, t]) => <Chip key={k} on={!!g(k)} onClick={() => set(k, g(k) ? '' : '1')}>{t}</Chip>)}</div>
      <div className="flex min-h-12 items-center justify-between"><p className="text-sm text-ink2" aria-live="polite">{list.length} bài</p>{FILTERS.some(k => g(k)) && <Btn v="ghost" onClick={() => setSp({}, { replace: true })}>Bỏ lọc</Btn>}</div>
      {list.length ? <Card className="!py-1"><div className="divide-y divide-line">{list.slice(0, n).map(e => <ExRow key={e.id} ex={e} right={<FavBtn id={e.id} />} />)}</div></Card> : <Empty title="Không có bài phù hợp">{g('yt') ? 'Bấm ngôi sao ở mỗi bài để lưu vào đây.' : 'Thử bớt điều kiện lọc hoặc tự tạo bài mới.'}</Empty>}
      {list.length > n && <Btn className="w-full" onClick={() => setN(n + 60)}>Xem thêm {list.length - n} bài</Btn>}</>}
    {tab === 'body' && <><Card><BodyMap primary={m ? [m] : []} onPick={x => set('co', x)} className="h-[min(56dvh,460px)]" /><p className="mt-2 text-center text-sm text-ink2">{m ? `Đang chọn: ${MUSCLES[m]}` : 'Chạm vào một nhóm cơ để xem bài tập.'}</p></Card>
      <div className="scrollx">{(Object.entries(MUSCLES) as [Muscle, string][]).map(([k, t]) => <Chip key={k} on={m === k} onClick={() => set('co', k)}>{t}</Chip>)}</div>
      {m && <Card className="!py-1"><h2 className="pt-3 text-lg font-semibold">{MUSCLES[m]}: {byM.length} bài</h2><div className="divide-y divide-line">{byM.slice(0, n).map(e => <ExRow key={e.id} ex={e} sub={`${e.primary.includes(m) ? 'Cơ chính' : 'Cơ phụ'} · ${DIFF[e.difficulty]} · ${e.equipment.map(q => EQ.get(q)?.name).join(', ')}`} right={<FavBtn id={e.id} />} />)}</div></Card>}{m && byM.length > n && <Btn className="w-full" onClick={() => setN(n + 60)}>Xem thêm {byM.length - n} bài</Btn>}</>}
    {tab === 'equip' && Object.entries(EQ_CATS).map(([c, t]) => <Card key={c} className="!py-2"><h2 className="py-2 text-lg font-semibold">{t}</h2><div className="divide-y divide-line">{EQUIPMENT.filter(e => e.category === c).map(e => <Link key={e.id} to={`/dung-cu/${e.id}`} className="flex min-h-14 items-center justify-between gap-2 py-2"><span><span className="block font-medium">{e.name}</span><span className="text-sm text-ink2">{allExercises().filter(x => x.equipment.includes(e.id)).length} bài</span></span><ChevronRight className="text-ink2" /></Link>)}</div></Card>)}
  </Page>
}
export function EquipmentDetail() {
  const e = EQ.get(useParams().id ?? ''), { gym } = useStore()
  if (!e) return <Page title="Dụng cụ" back="/bai-tap?tab=equip"><Empty title="Không tìm thấy dụng cụ này" /></Page>
  const ex = allExercises().filter(x => x.equipment.includes(e.id)), has = gym.equipment.includes(e.id)
  return <Page title={e.name} back><p className="-mt-3 text-ink2">{e.nameEn}</p>{e.id !== 'none' && <Tag tone={has ? 'good' : ''}>{has ? 'Có' : 'Không có'} ở "{gym.name}"</Tag>}
    <Card><H2>Công dụng</H2><p>{e.purpose}</p></Card><Card><H2>{e.id === 'none' ? 'Chuẩn bị' : 'Cách chỉnh và chuẩn bị'}</H2><ol className="list-decimal space-y-2 pl-5">{e.setup.map(s => <li key={s}>{s}</li>)}</ol></Card><Card><H2>Lỗi hay gặp</H2><ul className="list-disc space-y-2 pl-5">{e.mistakes.map(s => <li key={s}>{s}</li>)}</ul></Card>
    <Card className="!py-1"><h2 className="pt-3 text-lg font-semibold">Bài liên quan ({ex.length})</h2><div className="divide-y divide-line">{ex.map(x => <ExRow key={x.id} ex={x} />)}</div></Card></Page>
}
function MyNote({ id }: { id: string }) {
  const n = useLiveQuery(() => db.notes.get(id), [id])
  return n && (n.text || n.seat || n.machine) ? <Card><H2>Ghi chú của bạn</H2>{n.seat && <p>Ghế: {n.seat}</p>}{n.machine && <p>Cài đặt máy: {n.machine}</p>}{n.text && <p className="whitespace-pre-wrap">{n.text}</p>}</Card> : null
}
/** Phần hướng dẫn dùng chung cho trang bài tập và cửa sổ trong lúc tập */
export const Guide = ({ e }: { e: Exercise }) => <>
  {e.needsCoach && <p className="flex gap-2 rounded-xl bg-badbg p-3 font-medium text-bad"><ShieldAlert className="shrink-0" />Cần HLV hướng dẫn trực tiếp trước khi tập với tạ.</p>}
  <Illustration key={e.id} ex={e} />
  {e.steps.length > 0 && <Card><H2>Cách thực hiện</H2><ol className="space-y-3">{e.steps.map((s, i) => <li key={i} className="flex gap-3"><span className="num flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-lg text-bg">{i + 1}</span><span>{s}</span></li>)}</ol></Card>}
  {e.breathing && <Card><H2>Cách thở</H2><p>{e.breathing}</p></Card>}
  {e.mistakes.length > 0 && <Card><H2>Lỗi thường gặp</H2><ul className="space-y-3">{e.mistakes.map((m, i) => <li key={i}><b className="block font-medium text-bad">{m.error}</b><span>Cách sửa: {m.fix}</span></li>)}</ul></Card>}
  {(e.safety || e.bail) && <Card><H2>An toàn</H2>{e.safety && <p>{e.safety}</p>}{e.bail && <div className="mt-3 rounded-xl border-2 border-bad p-3"><h3 className="font-semibold text-bad">Khi không đẩy hoặc kéo nổi</h3><p>{e.bail}</p></div>}<p className="mt-3 text-sm text-ink2">Dừng khi đau nhói, chóng mặt hoặc đau ngực. Có chấn thương hay bệnh nền: hỏi bác sĩ trước.</p></Card>}
</>
export function ExerciseDetail() {
  const { id = '' } = useParams(), { settings: { goal, unit }, history, prs, gym } = useStore(), nav = useNavigate(), [del, setDel] = useState(false)
  if (!hasEx(id)) return <Page title="Bài tập" back="/bai-tap"><Empty title="Không tìm thấy bài này">Bài có thể đã bị xóa.</Empty></Page>
  const e = getEx(id), rx = e.prescription[goal], best = prs.best.get(id), hist = history.filter(w => w.entries.some(x => x.exerciseId === id && mainSets(x).length)).sort(byTime)
  const key: BestKey = e.log === 'weight_reps' ? 'e1rm' : e.log === 'reps' ? 'reps' : e.log === 'time' ? 'sec' : 'meters'
  const pts = hist.map(w => ({ label: date(w.startedAt, { day: 'numeric', month: 'numeric' }), full: date(w.startedAt), v: Math.max(0, ...w.entries.filter(x => x.exerciseId === id).flatMap(mainSets).map(s => setBest(e, s)[key] ?? 0)) })).filter(p => p.v > 0).slice(-20).map(p => ({ ...p, v: key === 'e1rm' ? toUnit(p.v, unit) : p.v }))
  const rel = (t: string, ids: (string | null)[]) => { const l = ids.filter((x): x is string => !!x && hasEx(x)); return l.length > 0 && <div><h3 className="pt-3 text-sm font-semibold text-ink2">{t}</h3><div className="divide-y divide-line">{l.map(x => <ExRow key={x} ex={getEx(x)} />)}</div></div> }
  return <Page title={e.name} back right={<FavBtn id={id} />}>
    {e.nameEn && <p className="-mt-2 text-ink2">{e.nameEn}</p>}
    <div className="flex flex-wrap gap-2"><Tag>{DIFF[e.difficulty]}</Tag><Tag>{TYPES[e.type]}</Tag><Tag>{PATTERNS[e.pattern]}</Tag><Tag>{LOGS[e.log]}</Tag><Tag>{e.unilateral ? 'Tập từng bên' : 'Tập hai bên'}</Tag>{!available(e, gym) && <Tag tone="bad">Thiếu dụng cụ ở phòng này</Tag>}</div>
    <MyNote id={id} />
    <Guide e={e} />
    <Card><H2>Cơ tác động</H2><div className="flex gap-4"><BodyMap primary={e.primary} secondary={e.secondary} className="h-44 shrink-0" /><dl className="space-y-2"><div><dt className="text-sm text-ink2">Cơ chính (đỏ đậm)</dt><dd className="font-medium">{e.primary.map(m => MUSCLES[m]).join(', ')}</dd></div><div><dt className="text-sm text-ink2">Cơ phụ (đỏ nhạt)</dt><dd>{e.secondary.map(m => MUSCLES[m]).join(', ') || 'Không đáng kể'}</dd></div></dl></div><div className="mt-2 text-sm text-ink2">Dụng cụ</div><div className="flex flex-wrap gap-x-4">{e.equipment.map(q => <Link key={q} to={`/dung-cu/${q}`} className="inline-flex min-h-12 items-center font-medium text-link underline">{EQ.get(q)?.name}</Link>)}</div></Card>
    <Card><H2>Gợi ý cho mục tiêu {GOALS[goal].toLowerCase()}</H2><dl className="grid grid-cols-2 gap-3">{([['Số hiệp', rx.sets], ['Số lần', rx.reps], [e.log === 'distance' && e.pattern === 'carry' ? 'Quãng đường' : 'Thời gian', rx.time], ['Nghỉ giữa hiệp', rx.rest]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-ink2">{k}</dt><dd className="font-semibold first-letter:uppercase">{v}</dd></div>)}</dl>
      <details><summary className="flex min-h-12 cursor-pointer items-center text-link">Xem mục tiêu khác</summary><ul className="space-y-2 text-sm">{Object.entries(GOALS).filter(([k]) => k !== goal).map(([k, t]) => { const r = e.prescription[k as keyof typeof e.prescription]; return <li key={k}><b>{t}:</b> {r.sets} hiệp; số lần: {r.reps}; thời gian: {r.time}; nghỉ: {r.rest}</li> })}</ul></details></Card>
    {hist.length > 0 && <Card>{best && <><H2>Kỷ lục của bạn</H2><dl className="grid grid-cols-2 gap-3">{(Object.entries(best) as [BestKey, { value: number; at: number }][]).map(([k, v]) => <div key={k}><dt className="text-sm text-ink2">{PRL[k]}</dt><dd className="num text-2xl">{prText(k, v.value, unit)}</dd><dd className="text-sm text-ink2">{date(v.at)}</dd></div>)}</dl></>}{pts.length > 1 && <div className="mt-4"><Chart kind="line" data={pts} title={PRL[key]} unit={key === 'e1rm' ? unit : key === 'reps' ? 'lần' : key === 'sec' ? 'giây' : 'm'} /></div>}
      <h3 className="mt-3 font-medium">Gần đây</h3><ul className="text-sm">{hist.slice(-5).reverse().map(w => <li key={w.id}><Link to={`/buoi/${w.id}`} className="flex min-h-12 items-center justify-between gap-3"><span className="shrink-0 text-ink2">{date(w.startedAt)}</span><span className="text-right">{w.entries.filter(x => x.exerciseId === id).flatMap(mainSets).map(s => setText(e, s, unit)).join(', ')}</span></Link></li>)}</ul></Card>}
    {(e.alternatives.length > 0 || e.easier || e.harder) && <Card className="!pt-1">{rel('Bài dễ hơn', [e.easier])}{rel('Bài khó hơn', [e.harder])}{rel('Bài thay thế', e.alternatives)}</Card>}
    {e.custom ? <div className="grid grid-cols-2 gap-3"><Btn onClick={() => nav(`/bai-tap/${id}/sua`)}><Pencil size={18} />Sửa bài</Btn><Btn v="danger" onClick={() => setDel(true)}><Trash2 size={18} />Xóa bài</Btn></div> : <p className="text-sm text-ink2">Nội dung viết lại bằng tiếng Việt, có tham khảo free-exercise-db. Hình do app tự vẽ.</p>}
    <Confirm open={del} danger title="Xóa bài tự tạo?" body={`"${e.name}" sẽ biến mất khỏi thư viện và giáo án. Lịch sử tập vẫn còn nhưng hiện tên "Bài đã xóa".`} ok="Xóa bài" onClose={() => setDel(false)} onOk={async () => { await db.transaction('rw', db.customExercises, db.favorites, db.programs, async () => { await db.customExercises.delete(id); await db.favorites.delete(id); await db.programs.toCollection().modify(p => { p.days.forEach(d => { d.items = d.items.filter(i => i.exerciseId !== id) }) }) }); nav('/bai-tap', { replace: true }) }} />
  </Page>
}
const Pick = ({ label, v, o, on }: { label: string; v: string; o: [string, string][]; on: (v: string) => void }) => <Field label={label}><select className="field" value={v} onChange={x => on(x.target.value)}>{o.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></Field>
export function CustomForm() {
  const { id } = useParams(), nav = useNavigate(), old = id && hasEx(id) && !isBuiltin(id) ? getEx(id) : null
  const [e, setE] = useState<Exercise>(() => old ?? blankExercise({ primary: [] })), [err, setErr] = useState(''), up = (p: Partial<Exercise>) => { setErr(''); setE(x => ({ ...x, ...p })) }
  const [steps, setSteps] = useState(old?.steps.join('\n') ?? ''), rx = defaultTarget(e, 'muscle')
  const [sets, setSets] = useState(String(rx.sets)), [lo, setLo] = useState(String(rx.repMin)), [hi, setHi] = useState(String(rx.repMax)), [rest, setRest] = useState(String(rx.restSec))
  const hold = e.log === 'time' || e.log === 'distance', metric = e.log === 'distance' && e.type !== 'cardio', two = e.volumeFactor / (e.unilateral ? 2 : 1) === 2
  const save = async () => {
    if (!e.name.trim()) return setErr('Hãy nhập tên bài tập.')
    if (!e.primary.length) return setErr('Chọn ít nhất một cơ chính.')
    if (![sets, lo, hi, rest].every(x => /^\d+$/.test(x)) || +sets < 1 || +sets > 20 || +lo < 1 || +hi < +lo) return setErr('Kiểm tra lại số hiệp, khoảng số lần và giờ nghỉ.')
    const NA = 'không áp dụng', p = { sets, reps: hold ? NA : `${lo}–${hi}`, time: hold ? `${lo}–${hi} ${metric ? 'm' : 'giây'}` : NA, rest: +rest ? `${rest} giây` : NA }
    await db.customExercises.put({ ...e, name: e.name.trim(), nameEn: e.nameEn.trim(), secondary: e.secondary.filter(m => !e.primary.includes(m)), equipment: e.equipment.length ? e.equipment : ['none'], steps: steps.split('\n').map(s => s.trim()).filter(Boolean), prescription: { strength: p, muscle: p, fatloss: p, health: p } })
    toast(old ? 'Đã lưu thay đổi.' : 'Đã tạo bài tập.'); nav(`/bai-tap/${e.id}`, { replace: true })
  }
  const muscles = (k: 'primary' | 'secondary', label: string) => <fieldset><legend className="mb-1 text-sm font-medium">{label}</legend><div className="flex flex-wrap gap-2">{(Object.entries(MUSCLES) as [Muscle, string][]).map(([m, t]) => <Chip key={m} on={e[k].includes(m)} onClick={() => up({ [k]: e[k].includes(m) ? e[k].filter(x => x !== m) : [...e[k], m] })}>{t}</Chip>)}</div></fieldset>
  return <Page title={old ? 'Sửa bài tập' : 'Tạo bài tập'} back>
    <Card className="space-y-4"><Field label="Tên bài"><input className="field" value={e.name} onChange={x => up({ name: x.target.value })} maxLength={80} /></Field><Field label="Tên tiếng Anh (không bắt buộc)"><input className="field" value={e.nameEn} onChange={x => up({ nameEn: x.target.value })} maxLength={80} /></Field>
      <Pick label="Nhóm bài" v={e.group} o={Object.entries(GROUPS)} on={v => up({ group: v as Exercise['group'] })} /><div className="grid grid-cols-2 gap-3"><Pick label="Cách ghi" v={e.log} o={Object.entries(LOGS)} on={v => up({ log: v as Exercise['log'] })} /><Pick label="Độ khó" v={String(e.difficulty)} o={Object.entries(DIFF)} on={v => up({ difficulty: +v as Exercise['difficulty'] })} /><Pick label="Loại" v={e.type} o={Object.entries(TYPES)} on={v => up({ type: v as Exercise['type'] })} /><Pick label="Chuyển động" v={e.pattern} o={Object.entries(PATTERNS)} on={v => up({ pattern: v as Exercise['pattern'] })} /></div>
      <Toggle label="Tập từng bên" on={e.unilateral} onChange={v => up({ unilateral: v, volumeFactor: (two ? 2 : 1) * (v ? 2 : 1) })} />{e.log === 'weight_reps' && <Toggle label="Cầm hai quả tạ" hint="Ghi cân nặng một quả, khối lượng nhân đôi" on={two} onChange={v => up({ volumeFactor: (v ? 2 : 1) * (e.unilateral ? 2 : 1) })} />}</Card>
    <Card className="space-y-4">{muscles('primary', 'Cơ chính')}{muscles('secondary', 'Cơ phụ')}</Card>
    <Card><fieldset><legend className="mb-1 text-sm font-medium">Dụng cụ cần có</legend><div className="flex flex-wrap gap-2">{EQUIPMENT.map(q => <Chip key={q.id} on={e.equipment.includes(q.id)} onClick={() => up({ equipment: q.id === 'none' ? ['none'] : e.equipment.includes(q.id) ? e.equipment.filter(x => x !== q.id) : [...e.equipment.filter(x => x !== 'none'), q.id] })}>{q.name}</Chip>)}</div></fieldset></Card>
    <Card className="space-y-4"><div className="grid grid-cols-2 gap-3">{([['Số hiệp', sets, setSets], ['Nghỉ (giây)', rest, setRest], [hold ? (metric ? 'Từ (mét)' : 'Từ (giây)') : 'Số lần từ', lo, setLo], ['Đến', hi, setHi]] as const).map(([l, v, f]) => <Field key={l} label={l}><input className="field" inputMode="numeric" value={v} onChange={x => { setErr(''); f(x.target.value) }} /></Field>)}</div><Field label="Các bước thực hiện" hint="Mỗi dòng là một bước"><textarea className="field" rows={5} value={steps} onChange={x => setSteps(x.target.value)} /></Field><Field label="Cách thở"><input className="field" value={e.breathing} onChange={x => up({ breathing: x.target.value })} /></Field><Field label="Lưu ý an toàn"><textarea className="field" rows={2} value={e.safety} onChange={x => up({ safety: x.target.value })} /></Field></Card>
    <Safety />{err && <p role="alert" className="rounded-xl bg-badbg p-3 text-bad">{err}</p>}<Btn v="primary" className="w-full" onClick={save}>{old ? 'Lưu thay đổi' : 'Tạo bài tập'}</Btn>
  </Page>
}
