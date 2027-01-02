import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Pencil, Plus, ShieldAlert, SlidersHorizontal, Timer, Trash2, X } from 'lucide-react'
import type { Exercise, Muscle } from '../types'
import { useStore } from '../lib/store'
import { db } from '../lib/db'
import { allExercises, available, EQ, EQUIPMENT, getEx, hasEx, isBuiltin, search } from '../lib/data'
import { DIFF, GOALS, GROUPS, LOGS, MUSCLES, PATTERNS, TYPES } from '../lib/labels'
import { blankExercise } from '../lib/backup'
import { byTime, defaultTarget, itemSets, programWeek, substitutes, targetUnit, mainSets, setBest, toUnit, type BestKey } from '../lib/logic'
import { date, PRL, prText, secs, setText, targetText } from '../lib/format'
import { Btn, Card, Chip, Confirm, Empty, Err, Field, H2, Page, Seg, Sheet, Tag, Toggle, toast } from '../components/ui'
import { EQ_CATS, ExRow, FavBtn, Safety, SearchBox } from '../components/shared'
import { BodyMap } from '../components/BodyMap'
import { hasPose, Illustration } from '../components/PoseFigure'
import { Chart } from '../components/Charts'

const FILTERS = { nhom: 'Nhóm bài', cochinh: 'Cơ chính', dc: 'Dụng cụ', kho: 'Độ khó', loai: 'Loại bài' } as const
const QUICK = { yt: 'Yêu thích', duoc: 'Tập được ở phòng này', tu: 'Bài tự tạo' } as const
const OPTS: Record<keyof typeof FILTERS, [string, string][]> = { nhom: Object.entries(GROUPS), cochinh: Object.entries(MUSCLES), dc: EQUIPMENT.map(e => [e.id, e.name]), kho: Object.entries(DIFF), loai: Object.entries(TYPES) }
type FK = keyof typeof FILTERS | keyof typeof QUICK
export function Library() {
  const { gym, favs, customCount } = useStore(), [sp, setSp] = useSearchParams(), [n, setN] = useState(40), [sheet, setSheet] = useState(false), chips = useRef<HTMLDivElement>(null)
  const g = (k: string) => sp.get(k) ?? '', set = (k: string, v: string) => {
    setN(40); const x = new URLSearchParams(sp); if (v) x.set(k, v); else x.delete(k)
    // Nhóm bài và cơ không có bài chung (ví dụ Vai và Ngực giữa) thì bỏ cái chọn trước, tránh ra 0 bài
    const grp = x.get('nhom'), mu = x.get('cochinh') as Muscle | null, other = k === 'nhom' ? 'cochinh' : 'nhom'
    if (v && grp && mu && (k === 'nhom' || k === 'cochinh') && !allExercises().some(e => e.group === grp && (e.primary.includes(mu) || e.secondary.includes(mu)))) { x.delete(other); toast(`Đã bỏ lọc ${other === 'nhom' ? GROUPS[grp as keyof typeof GROUPS] : MUSCLES[mu]} vì không có bài chung.`) }
    setSp(x, { replace: true })
  }
  const tab = (g('tab') || 'list') as 'list' | 'body' | 'equip', m = g('cochinh') as Muscle | ''
  // Danh sách và Bản đồ cơ dùng chung một bộ lọc, chỉ khác cách chọn cơ
  const { main, aux } = useMemo(() => {
    const all = search(allExercises().filter(e => (!g('nhom') || e.group === g('nhom')) && (!g('dc') || e.equipment.includes(g('dc'))) && (!g('kho') || e.difficulty === +g('kho')) && (!g('loai') || e.type === g('loai')) && (!g('yt') || favs.has(e.id)) && (!g('tu') || e.custom) && (!g('duoc') || available(e, gym))), g('q'))
    return m ? { main: all.filter(e => e.primary.includes(m)), aux: all.filter(e => !e.primary.includes(m) && e.secondary.includes(m)) } : { main: all, aux: [] }
  }, [sp, favs, gym, customCount])
  const on = ([...Object.keys(FILTERS), ...Object.keys(QUICK)] as FK[]).filter(k => g(k)), count = on.length, clear = () => { setN(40); setSp(tab === 'list' ? {} : { tab }, { replace: true }) }
  const name = (k: FK) => (k in QUICK ? QUICK[k as keyof typeof QUICK] : OPTS[k as keyof typeof FILTERS].find(o => o[0] === g(k))?.[1] ?? g(k))
  useEffect(() => { const c = chips.current, x = c?.querySelector<HTMLElement>('[aria-pressed=true]'); if (c && x) c.scrollTo({ left: x.offsetLeft - c.offsetLeft - c.clientWidth / 2 + x.clientWidth / 2 }) }, [m, tab])
  const rows = (l: Exercise[]) => <div className="divide-y divide-line">{l.map(e => <ExRow key={e.id} ex={e} right={<FavBtn id={e.id} />} />)}</div>
  const empty = <Empty title="Không có bài phù hợp"><p>{g('yt') && !favs.size ? 'Bấm ngôi sao ở mỗi bài để lưu vào đây.' : 'Thử bớt điều kiện lọc, hoặc tự tạo bài mới.'}</p><div className="mt-3 grid grid-cols-2 gap-2"><Btn disabled={!count && !g('q')} onClick={clear}>Bỏ lọc</Btn><Link to="/bai-tap/tao" className="flex min-h-12 items-center justify-center gap-1 rounded-xl bg-accent font-medium text-onaccent"><Plus size={18} />Tạo bài</Link></div></Empty>
  const bar = <div className="scrollx" role="group" aria-label="Bộ lọc"><Btn className="shrink-0 !rounded-full text-sm" onClick={() => setSheet(true)}><SlidersHorizontal size={18} />Bộ lọc{count > 0 && ` (${count})`}</Btn>
    {on.map(k => <button key={k} type="button" aria-label={`Bỏ lọc ${name(k)}`} onClick={() => set(k, '')} className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-bg">{name(k)}<X size={16} /></button>)}
    {(['yt', 'duoc'] as const).filter(k => !g(k)).map(k => <Chip key={k} onClick={() => set(k, '1')}>{QUICK[k]}</Chip>)}</div>
  return <Page title="Bài tập" right={<Link to="/bai-tap/tao" className="flex min-h-12 items-center gap-1 px-2 font-semibold text-link"><Plus size={20} />Tạo bài</Link>}>
    <Seg label="Cách xem" value={tab} onChange={v => set('tab', v === 'list' ? '' : v)} options={[['list', 'Danh sách'], ['body', 'Bản đồ cơ'], ['equip', 'Dụng cụ']]} />
    {tab === 'list' && <><SearchBox value={g('q')} onChange={v => set('q', v)} />{bar}
      {g('nhom') === 'boxing' && <Link to="/boxing" className="flex min-h-12 items-center justify-between rounded-xl bg-surface px-4 font-medium text-link">Combo và đồng hồ hiệp<ChevronRight /></Link>}
      <p className="!mt-2 text-sm text-ink2" aria-live="polite">{main.length} bài</p>
      {main.length ? <Card className="!mt-2 !py-1">{rows(main.slice(0, n))}</Card> : empty}
      {main.length > n && <Btn className="w-full" onClick={() => setN(n + 60)}>Xem thêm {main.length - n} bài</Btn>}</>}
    {tab === 'body' && <>{(on.some(k => k !== 'cochinh') || g('q')) && <div><p className="mb-1 text-sm text-ink2">Đang áp dụng bộ lọc của Danh sách{g('q') && `, từ khóa "${g('q')}"`}:</p>{bar}</div>}
      <Card><BodyMap primary={m ? [m] : []} onPick={x => set('cochinh', x === m ? '' : x)} className="h-[min(56dvh,460px)]" /><p className="mt-2 text-center text-sm text-ink2">{m ? `Đang chọn: ${MUSCLES[m]}` : 'Chạm vào một nhóm cơ để xem bài tập.'}</p></Card>
      <div className="scrollx" ref={chips}>{(Object.entries(MUSCLES) as [Muscle, string][]).map(([k, t]) => <Chip key={k} on={m === k} onClick={() => set('cochinh', m === k ? '' : k)}>{t}</Chip>)}</div>
      {m && !main.length && !aux.length && empty}
      {m && main.length > 0 && <Card className="!py-1"><h2 className="pt-3 text-lg font-semibold">{MUSCLES[m]}: {main.length} bài</h2>{rows(main.slice(0, n))}</Card>}
      {m && main.length <= n && aux.length > 0 && <Card className="!py-1"><h2 className="pt-3 text-lg font-semibold">Có tập phụ vào {MUSCLES[m].toLowerCase()}: {aux.length} bài</h2>{rows(aux.slice(0, n - main.length))}</Card>}
      {m && main.length + aux.length > n && <Btn className="w-full" onClick={() => setN(n + 60)}>Xem thêm {main.length + aux.length - n} bài</Btn>}</>}
    <Sheet open={sheet} onClose={() => setSheet(false)} title="Bộ lọc">{(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map(k => <Field key={k} label={FILTERS[k]}><select className="field" value={g(k)} onChange={e => set(k, e.target.value)}><option value="">Tất cả</option>{OPTS[k].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>)}
      {(Object.keys(QUICK) as (keyof typeof QUICK)[]).map(k => <Toggle key={k} label={QUICK[k]} on={!!g(k)} onChange={v => set(k, v ? '1' : '')} />)}
      <div className="sticky bottom-0 grid grid-cols-2 gap-3 bg-surface py-2"><Btn disabled={!count} onClick={clear}>Bỏ lọc</Btn><Btn v="primary" onClick={() => setSheet(false)}>Xem {main.length} bài</Btn></div></Sheet>
    {tab === 'equip' && Object.entries(EQ_CATS).map(([c, t]) => <Card key={c} className="!py-2"><h2 className="py-2 text-lg font-semibold">{t}</h2><div className="divide-y divide-line">{EQUIPMENT.filter(e => e.category === c).map(e => <Link key={e.id} to={`/dung-cu/${e.id}`} className="flex min-h-14 items-center justify-between gap-2 py-2"><span><span className="block font-medium">{e.name}</span><span className="text-sm text-ink2">{allExercises().filter(x => x.equipment.includes(e.id)).length} bài</span></span><ChevronRight className="text-ink2" /></Link>)}</div></Card>)}
  </Page>
}
export function EquipmentDetail() {
  const e = EQ.get(useParams().id ?? ''), { gym } = useStore()
  if (!e) return <Page title="Dụng cụ" back="/bai-tap?tab=equip"><Empty title="Không tìm thấy dụng cụ này" /></Page>
  const ex = allExercises().filter(x => x.equipment.includes(e.id)), has = gym.equipment.includes(e.id)
  return <Page title={e.name} back home="/bai-tap?tab=equip"><p className="-mt-3 text-ink2">{e.nameEn}</p>{e.id !== 'none' && <Tag tone={has ? 'good' : ''}>{has ? 'Có' : 'Không có'} ở "{gym.name}"</Tag>}
    <Card><H2>Công dụng</H2><p>{e.purpose}</p></Card><Card><H2>{e.id === 'none' ? 'Chuẩn bị' : 'Cách chỉnh và chuẩn bị'}</H2><ol className="list-decimal space-y-2 pl-5">{e.setup.map(s => <li key={s}>{s}</li>)}</ol></Card><Card><H2>Lỗi hay gặp</H2><ul className="list-disc space-y-2 pl-5">{e.mistakes.map(s => <li key={s}>{s}</li>)}</ul></Card>
    <Card className="!py-1"><h2 className="pt-3 text-lg font-semibold">Bài liên quan ({ex.length})</h2><div className="divide-y divide-line">{ex.map(x => <ExRow key={x.id} ex={x} />)}</div></Card></Page>
}
function MyNote({ id }: { id: string }) {
  const n = useLiveQuery(() => db.notes.get(id), [id])
  return n && (n.text || n.seat || n.machine) ? <Card><H2>Ghi chú của bạn</H2>{n.seat && <p>Ghế: {n.seat}</p>}{n.machine && <p>Cài đặt máy: {n.machine}</p>}{n.text && <p className="whitespace-pre-wrap">{n.text}</p>}</Card> : null
}
/** Phần hướng dẫn dùng chung cho trang bài tập và cửa sổ trong lúc tập */
export const Guide = ({ e, noMap }: { e: Exercise; noMap?: boolean }) => <>
  {e.needsCoach && <p className="flex gap-2 rounded-xl bg-badbg p-3 font-medium text-bad"><ShieldAlert className="shrink-0" />Cần HLV hướng dẫn trực tiếp trước khi tập với tạ.</p>}
  {(!noMap || hasPose(e.id)) && <Illustration key={e.id} ex={e} />}
  {e.steps.length > 0 && <Card><H2>Cách thực hiện</H2><ol className="space-y-3">{e.steps.map((s, i) => <li key={i} className="flex gap-3"><span className="num flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-lg text-bg">{i + 1}</span><span>{s}</span></li>)}</ol></Card>}
  {e.breathing && <Card><H2>Cách thở</H2><p>{e.breathing}</p></Card>}
  {e.mistakes.length > 0 && <Card><H2>Lỗi thường gặp</H2><ul className="space-y-3">{e.mistakes.map((m, i) => <li key={i}><b className="block font-medium text-bad">{m.error}</b><span>Cách sửa: {m.fix}</span></li>)}</ul></Card>}
  {(e.safety || e.bail) && <Card><H2>An toàn</H2>{e.safety && <p>{e.safety}</p>}{e.bail && <div className="mt-3 rounded-xl border-2 border-bad p-3"><h3 className="font-semibold text-bad">Khi không đẩy hoặc kéo nổi</h3><p>{e.bail}</p></div>}<p className="mt-3 text-sm text-ink2">Dừng khi đau nhói, chóng mặt hoặc đau ngực. Có chấn thương hay bệnh nền: hỏi bác sĩ trước.</p></Card>}
</>
export function ExerciseDetail() {
  const { id = '' } = useParams(), { settings: { goal, unit, activeProgramId, level }, history, prs, gym, programs } = useStore(), nav = useNavigate(), [del, setDel] = useState(false)
  if (!hasEx(id)) return <Page title="Bài tập" back="/bai-tap"><Empty title="Không tìm thấy bài này">Bài có thể đã bị xóa.</Empty></Page>
  const e = getEx(id), rx = e.prescription[goal], best = prs.best.get(id), hist = history.filter(w => w.entries.some(x => x.exerciseId === id && mainSets(x).length)).sort(byTime)
  const key: BestKey = e.log === 'weight_reps' ? 'e1rm' : e.log === 'reps' ? 'reps' : e.log === 'time' ? 'sec' : 'meters'
  const pts = hist.map(w => ({ label: date(w.startedAt, { day: 'numeric', month: 'numeric' }), full: date(w.startedAt), v: Math.max(0, ...w.entries.filter(x => x.exerciseId === id).flatMap(mainSets).map(s => setBest(e, s)[key] ?? 0)) })).filter(p => p.v > 0).slice(-20).map(p => ({ ...p, v: key === 'e1rm' ? toUnit(p.v, unit) : p.v }))
  const p = programs.find(x => x.id === activeProgramId), week = p ? programWeek(p, history) : 1, plan = p ? p.days.flatMap(d => d.items.filter(i => i.exerciseId === id).map(i => ({ d, i }))) : []
  // Mỗi bài liên quan chỉ hiện một lần; bài thiếu dụng cụ dồn xuống mục cuối
  const ids = [e.easier, e.harder, ...e.alternatives].filter((x): x is string => !!x && hasEx(x)), can = (x: string | null): x is string => !!x && hasEx(x) && available(getEx(x), gym)
  const easier = can(e.easier) ? [e.easier] : e.custom || e.difficulty === 1 ? [] : substitutes(e, gym, [id], 1, { easier: true }).map(x => x.id), harder = can(e.harder) ? [e.harder] : [], alt = [...new Set(e.alternatives.filter(can))].filter(x => !easier.includes(x) && !harder.includes(x))
  if (alt.length < 3 && !e.custom) alt.push(...substitutes(e, gym, [id, ...ids, ...easier], 3 - alt.length, { level }).map(x => x.id))
  const other = [...new Set(ids)].filter(x => !can(x)), rel = (t: string, l: string[]) => l.length > 0 && <div><h3 className="pt-3 text-sm font-semibold text-ink2">{t}</h3><div className="divide-y divide-line">{l.map(x => <ExRow key={x} ex={getEx(x)} />)}</div></div>
  return <Page title={e.name} back home="/bai-tap" right={<FavBtn id={id} />}>
    {e.nameEn && <p className="-mt-2 text-ink2">{e.nameEn}</p>}
    <div className="flex flex-wrap gap-2"><Tag>{DIFF[e.difficulty]}</Tag><Tag>{TYPES[e.type]}</Tag>{e.type === 'compound' && <Tag>Kiểu: {PATTERNS[e.pattern].toLowerCase()}</Tag>}<Tag>Ghi: {LOGS[e.log]}</Tag><Tag>{e.unilateral ? 'Tập từng bên' : 'Tập hai bên'}</Tag>{!available(e, gym) && <Tag tone="bad">Thiếu dụng cụ ở phòng này</Tag>}</div>
    <MyNote id={id} />
    {e.type === 'boxing' && <Link to={`/boxing?tab=dong-ho&bai=${id}`} className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-onaccent"><Timer size={20} />Tập bài này theo hiệp</Link>}
    <Guide e={e} noMap />
    <Card><H2>Cơ tác động</H2><div className="flex gap-4"><BodyMap primary={e.primary} secondary={e.secondary} className="h-44 shrink-0" /><dl className="space-y-2"><div><dt className="text-sm text-ink2">Cơ chính (đỏ đậm)</dt><dd className="font-medium">{e.primary.map(m => MUSCLES[m]).join(', ')}</dd></div><div><dt className="text-sm text-ink2">Cơ phụ (đỏ nhạt)</dt><dd>{e.secondary.map(m => MUSCLES[m]).join(', ') || 'Không đáng kể'}</dd></div></dl></div><div className="mt-2 text-sm text-ink2">Dụng cụ</div><div className="flex flex-wrap gap-x-4">{e.equipment.map(q => <Link key={q} to={`/dung-cu/${q}`} className="inline-flex min-h-12 items-center font-medium text-link underline">{EQ.get(q)?.name}</Link>)}</div></Card>
    {plan.length > 0 && p && <Card><H2>Trong giáo án của bạn</H2><p className="text-sm text-ink2">Buổi tập dùng số của giáo án {p.name}.</p><ul>{plan.map(({ d, i }) => <li key={i.id} className="flex min-h-10 items-center justify-between gap-3"><span>{d.name}</span><span className="num text-lg">{itemSets(p, i, week)} × {targetText(targetUnit(e), i.repMin, i.repMax)}{i.restSec > 0 && `, nghỉ ${secs(i.restSec)}`}</span></li>)}</ul></Card>}
    <Card><H2>{e.custom ? 'Mức bạn đã đặt' : `Gợi ý chung khi ${GOALS[goal].toLowerCase()}`}</H2><dl className="grid grid-cols-2 gap-3">{([['Số hiệp', rx.sets], ['Số lần', rx.reps], [e.log === 'distance' && e.pattern === 'carry' ? 'Quãng đường' : 'Thời gian', rx.time], ['Nghỉ giữa hiệp', rx.rest]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-ink2">{k}</dt><dd className="font-semibold first-letter:uppercase">{v}</dd></div>)}</dl>
      {!e.custom && <details><summary className="flex min-h-12 cursor-pointer items-center text-link">Xem mục tiêu khác</summary><ul className="space-y-2 text-sm">{Object.entries(GOALS).filter(([k]) => k !== goal).map(([k, t]) => { const r = e.prescription[k as keyof typeof e.prescription]; return <li key={k}><b>{t}:</b> {r.sets} hiệp; số lần: {r.reps}; thời gian: {r.time}; nghỉ: {r.rest}</li> })}</ul></details>}</Card>
    {hist.length > 0 && <Card>{best && <><H2>Kỷ lục của bạn</H2><dl className="grid grid-cols-2 gap-3">{(Object.entries(best) as [BestKey, { value: number; at: number }][]).map(([k, v]) => <div key={k}><dt className="text-sm text-ink2">{PRL[k]}</dt><dd className="num text-2xl">{prText(k, v.value, unit)}</dd><dd className="text-sm text-ink2">{date(v.at)}</dd></div>)}</dl></>}{pts.length > 1 && <div className="mt-4"><Chart kind="line" data={pts} title={PRL[key]} unit={key === 'e1rm' ? unit : key === 'reps' ? 'lần' : key === 'sec' ? 'giây' : 'm'} /></div>}
      <h3 className="mt-3 font-medium">Gần đây</h3><ul className="text-sm">{hist.slice(-5).reverse().map(w => <li key={w.id}><Link to={`/buoi/${w.id}`} className="flex min-h-12 items-center justify-between gap-3"><span className="shrink-0 text-ink2">{date(w.startedAt)}</span><span className="text-right">{w.entries.filter(x => x.exerciseId === id).flatMap(mainSets).map(s => setText(e, s, unit)).join(', ')}</span></Link></li>)}</ul></Card>}
    {easier.length + harder.length + alt.length + other.length > 0 && <Card className="!pt-1">{rel('Bài dễ hơn', easier)}{rel('Bài khó hơn', harder)}{rel('Bài thay thế', alt)}{rel('Cần dụng cụ phòng này chưa có', other)}</Card>}
    {e.custom ? <div className="grid grid-cols-2 gap-3"><Btn onClick={() => nav(`/bai-tap/${id}/sua`)}><Pencil size={18} />Sửa bài</Btn><Btn v="danger" onClick={() => setDel(true)}><Trash2 size={18} />Xóa bài</Btn></div> : <p className="text-sm text-ink2">{e.type === 'boxing' ? 'Nội dung và hình do app tự viết, tự vẽ. Học boxing nên có huấn luyện viên sửa tư thế.' : 'Nội dung viết lại bằng tiếng Việt, có tham khảo free-exercise-db. Hình do app tự vẽ.'}</p>}
    <Confirm open={del} danger title="Xóa bài tự tạo?" body={`"${e.name}" sẽ biến mất khỏi thư viện và giáo án. Lịch sử tập vẫn còn nhưng hiện tên "Bài đã xóa".`} ok="Xóa bài" onClose={() => setDel(false)} onOk={async () => { await db.transaction('rw', db.customExercises, db.favorites, db.programs, async () => { await db.customExercises.delete(id); await db.favorites.delete(id); await db.programs.toCollection().modify(p => { p.days.forEach(d => { d.items = d.items.filter(i => i.exerciseId !== id) }) }) }); nav('/bai-tap', { replace: true }) }} />
  </Page>
}
const Pick = ({ label, v, o, on }: { label: string; v: string; o: [string, string][]; on: (v: string) => void }) => <Field label={label}><select className="field" value={v} onChange={x => on(x.target.value)}>{o.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></Field>
export function CustomForm() {
  const { id } = useParams(), nav = useNavigate(), old = id && hasEx(id) && !isBuiltin(id) ? getEx(id) : null
  const [e, setE] = useState<Exercise>(() => old ?? blankExercise({ primary: [] })), [err, setErr] = useState<Record<string, string>>({}), form = useRef<HTMLDivElement>(null), ok = (...k: string[]) => setErr(x => Object.fromEntries(Object.entries(x).filter(([y]) => !k.includes(y)))), up = (p: Partial<Exercise>) => { ok(...Object.keys(p)); setE(x => ({ ...x, ...p })) }
  const [steps, setSteps] = useState(old?.steps.join('\n') ?? ''), rx = defaultTarget(e, 'muscle')
  const [sets, setSets] = useState(String(rx.sets)), [lo, setLo] = useState(String(rx.repMin)), [hi, setHi] = useState(String(rx.repMax)), [rest, setRest] = useState(String(rx.restSec))
  const hold = e.log === 'time' || e.log === 'distance', metric = e.log === 'distance' && e.type !== 'cardio', two = e.volumeFactor / (e.unilateral ? 2 : 1) === 2
  const save = async () => {
    const x: Record<string, string> = {}, int = (k: string, v: string, min: number, max: number, what: string) => { if (!/^\d+$/.test(v.trim()) || +v < min || +v > max) x[k] = `${what} từ ${min} đến ${max}.` }
    if (!e.name.trim()) x.name = 'Nhập tên bài tập.'
    if (!e.primary.length) x.primary = 'Chọn ít nhất một cơ chính.'
    int('sets', sets, 1, 20, 'Số hiệp'); int('rest', rest, 0, 900, 'Giờ nghỉ'); int('lo', lo, 1, 9999, 'Nhập số'); int('hi', hi, 1, 9999, 'Nhập số')
    if (!x.lo && !x.hi && +hi < +lo) x.hi = `Phải bằng hoặc lớn hơn ${+lo}.`
    setErr(x)
    if (Object.keys(x).length) { setTimeout(() => { const f = form.current?.querySelector<HTMLElement>('[aria-invalid=true]'); f?.focus({ preventScroll: true }); f?.scrollIntoView({ block: 'center' }) }); return }
    const NA = 'không áp dụng', p = { sets, reps: hold ? NA : `${lo}–${hi}`, time: hold ? `${lo}–${hi} ${metric ? 'm' : 'giây'}` : NA, rest: +rest ? `${rest} giây` : NA }
    await db.customExercises.put({ ...e, name: e.name.trim(), nameEn: e.nameEn.trim(), secondary: e.secondary.filter(m => !e.primary.includes(m)), equipment: e.equipment.length ? e.equipment : ['none'], steps: steps.split('\n').map(s => s.trim()).filter(Boolean), prescription: { strength: p, muscle: p, fatloss: p, health: p } })
    toast(old ? 'Đã lưu thay đổi.' : 'Đã tạo bài tập.'); nav(`/bai-tap/${e.id}`, { replace: true })
  }
  const muscles = (k: 'primary' | 'secondary', label: string) => <fieldset tabIndex={-1} aria-invalid={!!err[k]} className={err[k] ? 'rounded-xl !border-2 p-2' : ''}><legend className="mb-1 text-sm font-medium">{label}</legend><div className="flex flex-wrap gap-2">{(Object.entries(MUSCLES) as [Muscle, string][]).filter(([m]) => k === 'primary' || !e.primary.includes(m)).map(([m, t]) => <Chip key={m} on={e[k].includes(m)} onClick={() => up({ [k]: e[k].includes(m) ? e[k].filter(x => x !== m) : [...e[k], m], ...(k === 'primary' ? { secondary: e.secondary.filter(x => x !== m) } : {}) })}>{t}</Chip>)}</div>{k === 'secondary' && e.primary.length > 0 && <p className="mt-2 text-sm text-ink2">Cơ đã chọn làm cơ chính không hiện ở đây.</p>}<Err>{err[k]}</Err></fieldset>
  return <Page title={old ? 'Sửa bài tập' : 'Tạo bài tập'} back home="/bai-tap"><div ref={form} className="space-y-4">
    <Card className="space-y-4"><Field label="Tên bài" error={err.name}><input className="field" aria-invalid={!!err.name} value={e.name} onChange={x => up({ name: x.target.value })} maxLength={80} /></Field><Field label="Tên tiếng Anh (không bắt buộc)"><input className="field" value={e.nameEn} onChange={x => up({ nameEn: x.target.value })} maxLength={80} /></Field>
      <Pick label="Nhóm bài" v={e.group} o={Object.entries(GROUPS)} on={v => up({ group: v as Exercise['group'] })} /><div className="grid grid-cols-2 gap-3"><Pick label="Cách ghi" v={e.log} o={Object.entries(LOGS)} on={v => up({ log: v as Exercise['log'] })} /><Pick label="Độ khó" v={String(e.difficulty)} o={Object.entries(DIFF)} on={v => up({ difficulty: +v as Exercise['difficulty'] })} /><Pick label="Loại" v={e.type} o={Object.entries(TYPES)} on={v => up({ type: v as Exercise['type'] })} /><Pick label="Chuyển động" v={e.pattern} o={Object.entries(PATTERNS)} on={v => up({ pattern: v as Exercise['pattern'] })} /></div>
      <Toggle label="Tập từng bên" on={e.unilateral} onChange={v => up({ unilateral: v, volumeFactor: (two ? 2 : 1) * (v ? 2 : 1) })} />{e.log === 'weight_reps' && <Toggle label="Cầm hai quả tạ" hint="Ghi cân nặng một quả, khối lượng nhân đôi" on={two} onChange={v => up({ volumeFactor: (v ? 2 : 1) * (e.unilateral ? 2 : 1) })} />}</Card>
    <Card className="space-y-4">{muscles('primary', 'Cơ chính')}{muscles('secondary', 'Cơ phụ')}</Card>
    <Card><fieldset><legend className="mb-1 text-sm font-medium">Dụng cụ cần có</legend><div className="flex flex-wrap gap-2">{EQUIPMENT.map(q => <Chip key={q.id} on={e.equipment.includes(q.id)} onClick={() => up({ equipment: q.id === 'none' ? ['none'] : e.equipment.includes(q.id) ? e.equipment.filter(x => x !== q.id) : [...e.equipment.filter(x => x !== 'none'), q.id] })}>{q.name}</Chip>)}</div></fieldset></Card>
    <Card className="space-y-4"><div className="grid grid-cols-2 gap-3">{([['sets', 'Số hiệp', sets, setSets], ['rest', 'Nghỉ (giây)', rest, setRest], ['lo', hold ? (metric ? 'Từ (mét)' : 'Từ (giây)') : 'Số lần từ', lo, setLo], ['hi', 'Đến', hi, setHi]] as const).map(([k, l, v, f]) => <Field key={k} label={l} error={err[k]}><input className="field" type="text" inputMode="numeric" pattern="[0-9]*" aria-invalid={!!err[k]} value={v} onChange={x => { ok(k); f(x.target.value) }} /></Field>)}</div><Field label="Các bước thực hiện" hint="Mỗi dòng là một bước"><textarea className="field" rows={5} value={steps} onChange={x => setSteps(x.target.value)} /></Field><Field label="Cách thở"><input className="field" value={e.breathing} onChange={x => up({ breathing: x.target.value })} /></Field><Field label="Lưu ý an toàn"><textarea className="field" rows={2} value={e.safety} onChange={x => up({ safety: x.target.value })} /></Field></Card>
    <Safety />{Object.keys(err).length > 0 && <p className="rounded-xl bg-badbg p-3 text-bad">Còn {Object.keys(err).length} chỗ cần sửa, đã đánh dấu đỏ ở trên.</p>}<Btn v="primary" className="w-full" onClick={save}>{old ? 'Lưu thay đổi' : 'Tạo bài tập'}</Btn>
  </div></Page>
}
