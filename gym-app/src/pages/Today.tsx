import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Calculator, Play, Timer } from 'lucide-react'
import { useStore } from '../lib/store'
import { patchSettings } from '../lib/db'
import { available, getEx } from '../lib/data'
import { addWeeks, currentPhase, DAY, dayKey, deloadAdvice, itemSets, nextDay, newWorkout, programWeek, quickWorkout, recovery, targetUnit, weekStart, weekStreak, workoutFromDay, type Focus } from '../lib/logic'
import { VGROUPS, type VGroup } from '../lib/labels'
import { startWorkout } from '../lib/actions'
import { date, targetText } from '../lib/format'
import { Btn, Card, Empty, H2, Page, Seg, toast } from '../components/ui'
import { Cover } from '../components/shared'

export default function Today() {
  const { settings, history, active, programs, gym, ctx, overrides } = useStore(), nav = useNavigate()
  const [min, setMin] = useState('30'), [focus, setFocus] = useState<Focus>('auto'), [dayId, setDayId] = useState<string | null>(null)
  const p = programs.find(x => x.id === settings.activeProgramId), day = p && (p.days.find(d => d.id === dayId) ?? nextDay(p, history)), week = p ? programWeek(p, history) : 1, phase = p && currentPhase(p, week)
  const ws = weekStart(Date.now()), keys = new Set(history.map(w => dayKey(w.startedAt))), adv = useMemo(() => deloadAdvice(history, settings), [history, settings]), deloading = (settings.deloadUntil ?? 0) > Date.now()
  const rec = recovery(history, overrides), low = (Object.keys(rec) as VGroup[]).filter(v => rec[v].percent < 60), miss = day?.items.filter(i => !available(getEx(i.exerciseId), gym)).length ?? 0
  const sets = active?.entries.flatMap(e => e.sets) ?? []
  const begin = () => { if (!p || !day) return; const w = workoutFromDay(p, day, ctx), lost = day.items.length - w.entries.filter(e => e.section === 'main').length; if (lost) toast(`Bỏ qua ${lost} bài vì phòng gym này không có dụng cụ thay thế.`); void startWorkout(w, nav) }
  return <Page title={date(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())}>
    {active && <Link to="/tap" className="flex min-h-16 items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-onaccent"><Timer /><span className="flex-1"><b className="block">Tiếp tục: {active.name}</b><span className="text-sm">Đã xong {sets.filter(x => x.done).length}/{sets.length} hiệp</span></span><Play /></Link>}
    {adv && !deloading && <Card><H2>Cân nhắc một tuần giảm tải</H2><p className="text-ink2">{adv.reason} Giảm tải nghĩa là bớt khoảng 40% số hiệp và 10% mức tạ trong 7 ngày. Đây chỉ là gợi ý, bạn quyết định.</p><div className="mt-3 grid grid-cols-2 gap-3"><Btn onClick={() => patchSettings({ deloadSnoozeUntil: Date.now() + 14 * DAY })}>Để sau 2 tuần</Btn><Btn v="primary" onClick={() => patchSettings({ deloadUntil: Date.now() + 7 * DAY, lastDeloadAt: Date.now() + 7 * DAY })}>Giảm tải 7 ngày</Btn></div></Card>}
    {deloading && <Card className="flex items-center justify-between gap-3"><p>Đang giảm tải đến {date(settings.deloadUntil!)}. Buổi mới tự bớt hiệp và mức tạ.</p><Btn onClick={() => patchSettings({ deloadUntil: null, lastDeloadAt: Date.now() })}>Kết thúc</Btn></Card>}
    {p && day && day.items.length ? <section className="overflow-hidden rounded-2xl bg-surface">
      <Cover name={p.cover} className="flex min-h-48 flex-col justify-end p-4"><p className="max-w-[60%] text-sm text-[#d5dbe2]">{p.name}{p.weeks ? `, tuần ${Math.min(week, p.weeks)}/${p.weeks}` : ''}</p><h2 className="max-w-[60%] text-3xl font-bold leading-tight">{day.name}</h2><p className="mt-1 max-w-[60%] text-sm">{day.items.length} bài, {day.items.reduce((a, i) => a + itemSets(p, i, week), 0)} hiệp</p></Cover>
      <div className="space-y-3 p-4">{phase && <p className="rounded-xl bg-surface2 p-3 text-sm"><b>{phase.title}.</b> {phase.note}</p>}{p.weeks && week > p.weeks && <p className="rounded-xl bg-surface2 p-3 text-sm">Bạn đã hoàn thành {p.weeks} tuần. <Link className="flex min-h-12 items-center font-semibold text-link underline" to="/giao-an">Chọn giáo án tiếp theo</Link></p>}
        {!active && <Btn v="primary" className="w-full !min-h-14 text-lg" onClick={begin}><Play size={20} />Bắt đầu buổi tập</Btn>}
        {p.days.length > 1 && <div className="scrollx" role="group" aria-label="Chọn buổi">{p.days.map(d => <button type="button" key={d.id} aria-pressed={d.id === day.id} onClick={() => setDayId(d.id)} className={`min-h-12 shrink-0 rounded-full px-4 text-sm font-medium ${d.id === day.id ? 'bg-ink text-bg' : 'bg-surface2'}`}>{d.name}</button>)}</div>}
        <ul className="divide-y divide-line">{day.items.map(i => { const ex = getEx(i.exerciseId); return <li key={i.id} className="flex items-center justify-between gap-3 py-2"><Link to={`/bai-tap/${ex.id}`} className={`flex min-h-12 min-w-12 items-center ${available(ex, gym) ? '' : 'text-ink2 line-through'}`}>{ex.name}</Link><span className="num shrink-0 text-lg">{itemSets(p, i, week)} × {targetText(targetUnit(ex), i.repMin, i.repMax)}</span></li> })}</ul>
        {miss > 0 && <p className="text-sm text-ink2">{miss} bài thiếu dụng cụ ở "{gym.name}" sẽ được thay bằng bài tương tự nếu có.</p>}
      </div></section> : <Empty title={p ? 'Giáo án này chưa có bài tập' : 'Chưa chọn giáo án'}><Link className="inline-flex min-h-12 items-center font-semibold text-link underline" to={p ? `/giao-an/${p.id}/sua` : '/giao-an'}>{p ? 'Thêm bài vào giáo án' : 'Chọn hoặc tạo giáo án'}</Link></Empty>}
    <Card><H2 right={<span className="text-sm text-ink2">Chuỗi {weekStreak(history)} tuần</span>}>Tuần này</H2><div className="grid grid-cols-7 gap-1 text-center">{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d, i) => { const t = new Date(ws); t.setDate(t.getDate() + i); const k = dayKey(t.getTime()), on = keys.has(k); return <div key={d} className="text-sm"><div className="text-ink2">{d}</div><div className={`num mx-auto mt-1 flex size-10 items-center justify-center rounded-full text-lg ${on ? 'bg-accent text-onaccent' : 'bg-surface2'} ${k === dayKey(Date.now()) ? 'ring-2 ring-ink' : ''}`}>{t.getDate()}<span className="sr-only">{on ? ' đã tập' : ''}</span></div></div> })}</div><p className="mt-3 text-sm text-ink2">{history.filter(w => w.startedAt >= ws && w.startedAt < addWeeks(ws, 1)).length}/{settings.daysPerWeek} buổi theo kế hoạch.{low.length > 0 && <> Ước tính còn mỏi: {low.map(v => VGROUPS[v].toLowerCase()).join(', ')}.</>}</p></Card>
    {!active && <Card><H2>Tạo buổi tập nhanh</H2><div className="space-y-3"><Seg label="Thời gian" value={min} onChange={setMin} options={[['20', '20 phút'], ['30', '30 phút'], ['45', '45 phút'], ['60', '60 phút']]} /><Seg label="Vùng tập" value={focus} onChange={setFocus} options={[['auto', 'Tự chọn'], ['full', 'Toàn thân'], ['upper', 'Thân trên'], ['lower', 'Thân dưới']]} /><Btn className="w-full" onClick={() => { const w = quickWorkout(+min, focus, ctx, overrides); if (w.entries.length) void startWorkout(w, nav); else toast('Không có bài phù hợp với dụng cụ của phòng gym này.') }}>Tạo và bắt đầu</Btn><Btn v="ghost" className="w-full" onClick={() => startWorkout(newWorkout('Buổi tập tự do', [], ctx), nav)}>Buổi trống, tự thêm bài</Btn></div></Card>}
    <Link to="/cong-cu" className="flex min-h-14 items-center gap-3 rounded-2xl bg-surface px-4 font-medium"><Calculator />Tính bánh tạ, khởi động, đổi kg/lb</Link>
  </Page>
}
