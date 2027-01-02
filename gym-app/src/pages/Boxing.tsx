import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Pause, Play, SkipForward, Square } from 'lucide-react'
import type { Combo, Difficulty, Skill, Stance, WEntry, Workout } from '../types'
import { useStore } from '../lib/store'
import { mutateWorkout, patchSettings } from '../lib/db'
import { allExercises, COMBOS, getEx, PROGRAMS } from '../lib/data'
import { DIFF, SKILLS } from '../lib/labels'
import { armed, finishWorkout, startRounds } from '../lib/actions'
import { boxingStats, callAt, comboSay, cutPhase, finished, MIN_ROUND, mkPlan, phaseAt, TOKENS, WARN, type Plan } from '../lib/boxing'
import { bell, clack, hush, speak, unlockAudio, useNow, useViVoice, useWakeLock, vibrate } from '../lib/device'
import { boxText, clock, secs } from '../lib/format'
import { Btn, Card, Chip, Confirm, Empty, Field, H2, IconBtn, Page, Seg, Stepper, Tag, toast } from '../components/ui'
import { ExRow, FavBtn } from '../components/shared'
import { ComboFigure } from '../components/PoseFigure'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const Tokens = ({ seq, on = -1, big }: { seq: string[]; on?: number; big?: boolean }) => <span className="flex flex-wrap gap-1.5">{seq.map((t, i) => <span key={i} className={`num inline-flex items-center justify-center rounded-lg ${big ? 'min-h-14 min-w-14 px-3 text-3xl' : 'min-h-8 min-w-8 px-2 text-lg'} ${i === on ? 'bg-accent text-onaccent' : 'bg-surface2'}`}>{TOKENS[t].short}</span>)}</span>

// ───── Trang Boxing: kỹ thuật, combo, đồng hồ ─────
type Tab = 'ky-thuat' | 'combo' | 'dong-ho'
export function Boxing() {
  const { settings: s } = useStore(), [sp, setSp] = useSearchParams(), tab = (sp.get('tab') || 'ky-thuat') as Tab
  return <Page title="Boxing" back="/"><Seg label="Mục boxing" value={tab} onChange={v => setSp(v === 'ky-thuat' ? {} : { tab: v }, { replace: true })} options={[['ky-thuat', 'Kỹ thuật'], ['combo', 'Combo'], ['dong-ho', 'Đồng hồ']]} />
    {tab === 'ky-thuat' && <Skills stance={s.stance} />}{tab === 'combo' && <Combos />}{tab === 'dong-ho' && <Setup ex={sp.get('bai') ?? ''} />}</Page>
}
function Skills({ stance }: { stance: Stance }) {
  const [sp, setSp] = useSearchParams(), k = sp.get('nhom') as Skill | null, { programs } = useStore()
  const list = allExercises().filter(e => e.group === 'boxing'), groups = (Object.keys(SKILLS) as Skill[]).filter(x => !k || x === k), mine = PROGRAMS.filter(p => p.days.some(d => d.items.some(i => getEx(i.exerciseId).type === 'boxing'))).flatMap(p => programs.find(x => x.id === p.id) ?? [])
  return <>
    <Card className="space-y-2"><Seg label="Bạn thuận tay nào" value={stance} onChange={v => patchSettings({ stance: v })} options={[['orthodox', 'Thuận phải'], ['southpaw', 'Thuận trái']]} /><p className="text-sm text-ink2">{stance === 'orthodox' ? 'Chân trái và tay trái ở trước, tay phải là tay mạnh ở sau.' : 'Chân phải và tay phải ở trước, tay trái là tay mạnh ở sau.'} Hình và lời hướng dẫn đổi theo.</p></Card>
    {!k && <Card className="!py-1"><h2 className="pt-3 text-lg font-semibold">Giáo án có boxing</h2><div className="divide-y divide-line">{mine.map(p => <Link key={p.id} to={`/giao-an/${p.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2"><span><span className="block font-medium">{p.name}</span><span className="text-sm text-ink2">{p.days.length} buổi{p.weeks ? `, ${p.weeks} tuần` : ' mỗi tuần'}. {p.level}</span></span><ChevronRight className="shrink-0 text-ink2" /></Link>)}</div></Card>}
    <div className="scrollx" role="group" aria-label="Nhóm kỹ thuật"><Chip on={!k} onClick={() => setSp({}, { replace: true })}>Tất cả</Chip>{(Object.entries(SKILLS) as [Skill, string][]).map(([x, t]) => <Chip key={x} on={k === x} onClick={() => setSp({ nhom: x }, { replace: true })}>{t}</Chip>)}</div>
    {groups.map(x => <Card key={x} className="!py-1"><h2 className="pt-3 text-lg font-semibold">{SKILLS[x]}</h2><div className="divide-y divide-line">{list.filter(e => (e.skill ?? 'drill') === x).map(e => <ExRow key={e.id} ex={e} sub={`${DIFF[e.difficulty]}, ${e.equipment.includes('heavy_bag') ? 'cần bao cát' : e.equipment.includes('jump_rope') ? 'cần dây nhảy' : 'không cần dụng cụ'}`} right={<FavBtn id={e.id} />} />)}</div></Card>)}
    <p className="text-sm text-ink2">App dạy kỹ thuật một mình, không có bài đấu đối kháng. Muốn đấu tập, hãy đến phòng có huấn luyện viên và đồ bảo hộ.</p>
  </>
}
function Combos() {
  return <><p className="text-sm text-ink2">Mỗi số là một đòn: 1 jab, 2 cross, 3 và 4 hook trước và sau, 5 và 6 uppercut trước và sau. "Thân" là đánh vào thân.</p>
    {([1, 2, 3] as Difficulty[]).map(l => <Card key={l} className="!py-1"><h2 className="pt-3 text-lg font-semibold">Mức {DIFF[l].toLowerCase()}</h2><div className="divide-y divide-line">{COMBOS.filter(c => c.level === l).map(c => <Link key={c.id} to={`/boxing/combo/${c.id}`} className="flex min-h-16 items-center gap-3 py-3"><span className="min-w-0 flex-1"><span className="mb-1.5 block font-medium">{c.name}</span><Tokens seq={c.seq} /></span><ChevronRight className="shrink-0 text-ink2" /></Link>)}</div></Card>)}</>
}
export function ComboDetail() {
  const { id } = useParams(), c = COMBOS.find(x => x.id === id), nav = useNavigate(), [run, setRun] = useState(() => !still()), [on, setOn] = useState(-1), move = useCallback((i: number) => setOn(i), [])
  useStore()
  if (!c) return <Page title="Combo" back="/boxing?tab=combo"><Empty title="Không tìm thấy combo này" /></Page>
  const i = COMBOS.indexOf(c), go = (x?: Combo) => x && nav(`/boxing/combo/${x.id}`, { replace: true })
  return <Page title={c.name} back home="/boxing?tab=combo" right={<Tag>{DIFF[c.level]}</Tag>}>
    <div className="space-y-3 rounded-2xl bg-surface p-3"><ComboFigure key={c.id} seq={c.seq} run={run} onMove={move} className="mx-auto max-h-[40dvh] w-full" /><Tokens seq={c.seq} on={run ? on : -1} big /><Btn className="w-full" onClick={() => setRun(!run)}>{run ? <><Pause size={18} />Dừng</> : <><Play size={18} />Chạy</>}</Btn></div>
    <Card><H2>Vì sao tập combo này</H2><p>{c.why}</p><p className="mt-2"><b>Mẹo:</b> {c.tip}</p></Card>
    <Card className="!py-1"><h2 className="pt-3 text-lg font-semibold">Từng động tác</h2><ol className="divide-y divide-line">{c.seq.map((t, k) => <li key={k}><Link to={`/bai-tap/${TOKENS[t].ex}`} className="flex min-h-14 items-center gap-3"><span className="num w-16 shrink-0 text-xl">{TOKENS[t].short}</span><span className="flex-1 font-medium">{TOKENS[t].name}</span><ChevronRight className="text-ink2" /></Link></li>)}</ol></Card>
    <div className="grid grid-cols-2 gap-3"><Btn disabled={!i} onClick={() => go(COMBOS[i - 1])}><ChevronLeft size={18} />Combo trước</Btn><Btn disabled={i === COMBOS.length - 1} onClick={() => go(COMBOS[i + 1])}>Combo sau<ChevronRight size={18} /></Btn></div>
  </Page>
}
function CallSettings() {
  const { settings: s } = useStore(), voice = useViVoice()
  return <div className="space-y-3"><div><p className="mb-1 text-sm font-medium">Gọi combo trong hiệp</p><Seg label="Gọi combo trong hiệp" value={s.boxCall} onChange={v => patchSettings({ boxCall: v })} options={[['off', 'Tắt'], ['show', 'Hiện chữ'], ['voice', 'Hiện và đọc']]} /></div>
    {s.boxCall === 'voice' && !voice && <p className="rounded-xl bg-surface2 p-3 text-sm">Máy này chưa có giọng đọc tiếng Việt nên combo chỉ hiện trên màn hình. Cài thêm giọng tiếng Việt trong phần cài đặt giọng nói của máy để nghe đọc.</p>}
    {s.boxCall !== 'off' && <><div><p className="mb-1 text-sm font-medium">Mức combo</p><Seg label="Mức combo" value={String(s.boxLevel) as '1' | '2' | '3'} onChange={v => patchSettings({ boxLevel: +v as Difficulty })} options={[['1', 'Dễ'], ['2', 'Dễ và vừa'], ['3', 'Tất cả']]} /></div><Stepper label="Gọi mỗi" unit="giây" value={s.boxGap} step={1} min={4} max={30} onChange={v => patchSettings({ boxGap: Math.max(4, Math.round(v)) })} /></>}</div>
}
function Setup({ ex: want }: { ex: string }) {
  const { settings: s, ctx, active } = useStore(), nav = useNavigate(), list = allExercises().filter(e => e.type === 'boxing'), r0 = { ...s.boxRound, ...(list.some(e => e.id === want) ? { ex: want } : {}) }, [r, setR] = useState(r0), [busy, setBusy] = useState(false)
  const ex = list.find(e => e.id === r.ex) ?? list.find(e => e.id === 'boxing-shadow')!, ok = { ...r, ex: ex.id, rounds: Math.min(20, Math.max(1, Math.round(r.rounds))), work: Math.min(600, Math.max(20, Math.round(r.work))), rest: Math.min(300, Math.round(r.rest)) }
  const total = ok.rounds * ok.work + (ok.rounds - 1) * ok.rest
  return <><Card className="space-y-4"><Field label="Bài tập trong hiệp"><select className="field" value={ex.id} onChange={e => setR({ ...r, ex: e.target.value })}>{(Object.keys(SKILLS) as Skill[]).reverse().map(k => <optgroup key={k} label={SKILLS[k]}>{list.filter(e => (e.skill ?? 'drill') === k).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>)}</select></Field>
    <Stepper label="Số hiệp" value={r.rounds} step={1} min={1} max={20} onChange={v => setR({ ...r, rounds: v })} /><div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2"><Stepper label="Mỗi hiệp" unit="giây" value={r.work} step={30} min={20} max={600} onChange={v => setR({ ...r, work: v })} /><Stepper label="Nghỉ" unit="giây" value={r.rest} step={15} max={300} onChange={v => setR({ ...r, rest: v })} /></div>
    <p className="text-sm text-ink2">{ok.rounds} hiệp {secs(ok.work)}, nghỉ {secs(ok.rest)}. Tổng {clock(total * 1000)}.</p></Card>
    <Card><CallSettings /></Card>
    {ex.equipment.includes('heavy_bag') && <p className="rounded-xl bg-surface2 p-3 text-sm"><b>Trước khi đấm bao:</b> quấn tay, đeo găng, giữ cổ tay thẳng.</p>}
    {active && <p className="text-sm text-ink2">Bạn đang có buổi {active.name}. Các hiệp này sẽ được thêm vào buổi đó.</p>}
    <Btn v="primary" className="w-full !min-h-14 text-lg" disabled={busy} onClick={async () => { setBusy(true); speak(''); await patchSettings({ boxRound: ok }); await startRounds(ex, ok, ctx, nav) }}><Play size={20} />Bắt đầu</Btn></>
}

// ───── Đồng hồ đang chạy ─────
export function RoundTimer() {
  const { id } = useParams(), { active } = useStore(), e = active?.entries.find(x => x.id === id)
  if (!active || !e) return <Page title="Đồng hồ hiệp" back="/boxing?tab=dong-ho"><Empty title="Buổi tập này không còn mở"><Link className="inline-flex min-h-12 items-center font-semibold text-link underline" to="/boxing?tab=dong-ho">Tạo hiệp mới</Link></Empty></Page>
  return <Running key={e.id} w={active} e={e} />
}
const LABEL = { prep: 'Chuẩn bị', work: 'Đấm', rest: 'Nghỉ', done: 'Xong' } as const
function Running({ w, e }: { w: Workout; e: WEntry }) {
  const { settings: s } = useStore(), nav = useNavigate(), ex = getEx(e.exerciseId)
  // Chụp danh sách hiệp lúc mở; hiệp nào xong thì ghi ngay vào buổi tập
  const [todo] = useState(() => e.sets.filter(x => !x.done).map(x => ({ id: x.id, sec: x.sec || e.repMin }))), before = useRef(e.sets.length - todo.length).current
  const [plan, setPlan] = useState<Plan>(() => mkPlan(todo.map(x => x.sec), e.restSec)), [acc, setAcc] = useState(0), [t0, setT0] = useState<number | null>(() => (armed.id === e.id ? Date.now() : null)), [leave, setLeave] = useState(false)
  const now = useNow(100, t0 !== null), ms = acc + (t0 ? Math.max(0, now - t0) : 0), c = phaseAt(plan, ms), on = t0 !== null, started = on || ms > 0, over = c.phase === 'done' || !todo.length
  useWakeLock(on && !over && s.wakeLock); useEffect(() => { armed.id = null; document.title = 'Đồng hồ hiệp · Sổ Tập'; return hush }, [])
  const list = useMemo(() => COMBOS.filter(x => x.level <= s.boxLevel), [s.boxLevel, s.stance])
  const call = s.boxCall !== 'off' && c.phase === 'work' ? callAt(c.total - c.left, c.total, s.boxGap, c.round, list.length) : null, combo = call && list[call.pick]
  const n = finished(plan, ms), saved = useRef(0)
  useEffect(() => {
    if (n <= saved.current) return
    const from = saved.current; saved.current = n
    const got = todo.slice(from, n).map((x, i) => ({ id: x.id, sec: Math.round(plan.works[from + i]) })).filter(x => x.sec >= MIN_ROUND)
    if (got.length < n - from) toast(`Hiệp dưới ${MIN_ROUND} giây không được ghi.`)
    if (got.length) void mutateWorkout(w.id, x => { for (const y of x.entries.find(z => z.id === e.id)?.sets ?? []) { const g = got.find(k => k.id === y.id); if (g) Object.assign(y, { sec: g.sec, done: true, doneAt: Date.now() }) } })
  }, [n])
  // Chuông: vào hiệp 1 tiếng, hết hiệp 2 tiếng, xong hết 3 tiếng
  const key = `${c.phase}${c.round}`, last = useRef('prep0')
  useEffect(() => {
    if (last.current === key) return; last.current = key; hush()
    if (s.sound) bell(c.phase === 'work' ? 1 : c.phase === 'rest' ? 2 : 3); if (s.vibrate) vibrate(c.phase === 'work' ? 300 : [200, 100, 200])
  }, [key])
  const warn = on && c.phase === 'work' && c.left <= WARN && c.total > WARN * 2
  useEffect(() => { if (warn && s.sound) clack() }, [warn])
  const say = on && combo && s.boxCall === 'voice' ? `${key}-${call!.key}` : ''
  useEffect(() => { if (say && combo) speak(comboSay(combo.seq)) }, [say])
  const toggle = () => { if (on) { setAcc(ms); setT0(null); hush() } else { unlockAudio(); speak(''); setT0(Date.now()) } }
  const cut = () => setPlan(p => cutPhase(p, ms)), back = () => { if (c.phase === 'work' && ms > 0) setLeave(true); else nav('/tap', { replace: true }) }
  const rest = w.entries.some(x => x.sets.some(y => !y.done)), any = w.entries.some(x => x.sets.some(y => y.done)), st = boxingStats([w])
  if (over) return <Page title="Hết hiệp" back="/tap"><Card className="text-center"><p className="text-ink2">{ex.name}</p><p className="num mt-1 text-5xl">{e.sets.filter(x => x.done).length}/{e.sets.length}</p><p>hiệp đã ghi</p>{st.rounds > 0 && <p className="mt-2 text-sm text-ink2">Cả buổi: {boxText(st)}.</p>}</Card>
    {rest ? <><Btn v="primary" className="w-full !min-h-14" onClick={() => nav('/tap', { replace: true })}>Về buổi tập</Btn>{any && <Btn className="w-full" onClick={() => finishWorkout(w.id, nav)}>Kết thúc và lưu buổi</Btn>}</> : <><Btn v="primary" className="w-full !min-h-14" onClick={() => finishWorkout(w.id, nav)}>Lưu buổi tập</Btn><Btn className="w-full" onClick={() => nav('/tap', { replace: true })}>Tập thêm</Btn></>}</Page>
  const tone = c.phase === 'work' ? (warn ? 'bg-badbg text-bad' : 'bg-accent text-onaccent') : c.phase === 'rest' ? 'bg-goodbg text-good' : 'bg-surface2'
  return <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
    <header className="flex min-h-16 items-center gap-1"><IconBtn label="Về buổi tập" className="-ml-3" onClick={back}><ChevronLeft /></IconBtn><h1 className="min-w-0 flex-1 truncate font-bold">{ex.name}</h1></header>
    <div role="timer" aria-label={`${LABEL[c.phase]}, hiệp ${before + c.round + 1} trên ${e.sets.length}`} className={`rounded-3xl px-4 py-6 text-center ${tone}`}><p className="text-lg font-semibold">{c.phase === 'rest' ? `Nghỉ, sắp tới hiệp ${before + c.round + 2}/${e.sets.length}` : `${LABEL[c.phase]}, hiệp ${before + c.round + 1}/${e.sets.length}`}</p><p className="num text-[7.5rem] leading-none">{clock(Math.ceil(c.left - 1e-6) * 1000)}</p></div>
    <div className="my-4 flex gap-1.5" aria-hidden="true">{e.sets.map((x, i) => <span key={x.id} className={`h-2 flex-1 rounded ${x.done ? 'bg-good' : i === before + c.round && c.phase === 'work' ? 'bg-accent' : 'bg-line'}`} />)}</div>
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-2 text-center" aria-live="off">{combo ? <><Tokens seq={combo.seq} big /><p className="text-ink2">{combo.seq.map(t => TOKENS[t].name).join(', ')}</p></> : <p className="max-w-sm text-ink2">{c.phase === 'rest' ? 'Thở sâu bằng mũi, thả lỏng vai. Uống một ngụm nước.' : !started ? `Có ${phaseText(plan)} chuẩn bị trước hiệp đầu.` : ex.steps[0]}</p>}</div>
    <div className="grid grid-cols-2 gap-3"><Btn disabled={!started} className="!min-h-16" onClick={cut}>{c.phase === 'work' ? <><Square size={18} />Kết thúc hiệp</> : <><SkipForward size={18} />{c.phase === 'rest' ? 'Bỏ qua nghỉ' : 'Vào hiệp ngay'}</>}</Btn><Btn v="primary" className="!min-h-16 text-lg" onClick={toggle}>{on ? <><Pause size={20} />Tạm dừng</> : <><Play size={20} />{started ? 'Tiếp tục' : 'Bắt đầu'}</>}</Btn></div>
    <Confirm open={leave} title="Rời đồng hồ?" body="Các hiệp đã xong vẫn được giữ. Hiệp đang đấm dở sẽ không được ghi; muốn ghi thì bấm Kết thúc hiệp trước." ok="Rời đi" onClose={() => setLeave(false)} onOk={() => nav('/tap', { replace: true })} />
  </main>
}
const phaseText = (p: Plan) => secs(p.prep)
