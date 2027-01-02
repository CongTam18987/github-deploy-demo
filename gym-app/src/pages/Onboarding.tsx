import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronLeft } from 'lucide-react'
import type { Difficulty, Goal, Program } from '../types'
import { db, GYM_PRESETS, patchSettings, withLoads } from '../lib/db'
import { BUILTIN, EQ_COUNT, PROGRAMS } from '../lib/data'
import { GOALS, LEVELS } from '../lib/labels'
import { programFit, recommendProgram } from '../lib/logic'
import { Btn, IconBtn } from '../components/ui'
import { Cover, EquipmentPicker, Safety } from '../components/shared'

const Opt = ({ on, t, d, onClick }: { on: boolean; t: string; d?: string; onClick: () => void }) => <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-16 w-full rounded-2xl border-2 bg-surface px-4 py-3 text-left ${on ? 'border-accent' : 'border-transparent'}`}><span className="flex items-center justify-between gap-3 font-semibold">{t}<span className={`size-5 shrink-0 rounded-full border-2 ${on ? 'border-[6px] border-ink' : 'border-edge'}`} /></span>{d && <span className="block text-sm text-ink2">{d}</span>}</button>
const GOAL_D: Record<Goal, string> = { muscle: '8–12 lần mỗi hiệp, khối lượng vừa đến cao', strength: 'Tạ nặng, ít lần, nghỉ dài', fatloss: 'Giữ cơ bằng tập tạ, thêm cardio. Cân nặng phụ thuộc chủ yếu vào ăn uống.', health: 'Mức vừa sức, dễ duy trì' }
const LEVEL_D: Record<Difficulty, string> = { 1: 'Chưa tập hoặc dưới 6 tháng', 2: 'Khoảng 6 tháng đến 2 năm, biết các bài cơ bản', 3: 'Trên 2 năm tập đều' }
const TITLES = ['', 'Mục tiêu chính của bạn?', 'Bạn đã tập được bao lâu?', 'Mỗi tuần tập mấy buổi?', 'Bạn tập với dụng cụ nào?', 'Giáo án đề xuất']
export default function Onboarding() {
  const [step, setStep] = useState(0), [goal, setGoal] = useState<Goal>('muscle'), [level, setLevel] = useState<Difficulty>(1), [days, setDays] = useState(3), [preset, setPreset] = useState('full'), [custom, setCustom] = useState<string[] | null>(null), [pid, setPid] = useState<string | null>(null)
  const P = GYM_PRESETS.find(p => p.key === preset)!, edited = !!custom && [...custom].sort().join() !== [...P.gym.equipment].sort().join(), gym = useMemo(() => withLoads({ id: 'gym-default', name: edited ? 'Phòng tập của tôi' : P.name, ...P.gym, equipment: custom ?? P.gym.equipment }), [P, custom, edited]), fit = (p: Program) => programFit(p, gym), part = (p: Program) => fit(p).ok / fit(p).total, rec = recommendProgram({ level, daysPerWeek: days }, gym), chosen = pid ?? rec.id
  useEffect(() => { document.title = step ? `${TITLES[step]} · Sổ Tập` : 'Sổ Tập' }, [step])
  const go = (n: number) => { setStep(n); window.scrollTo(0, 0) }
  const done = () => db.transaction('rw', db.gyms, db.settings, db.programs, async () => { await db.gyms.put(gym); await patchSettings({ onboarded: true, goal, level, daysPerWeek: days, activeGymId: gym.id, activeProgramId: chosen }) })
  if (step === 0) return <Cover name="welcome" className="flex min-h-dvh flex-col justify-end"><div className="w-full bg-gradient-to-t from-[#0b0d11] via-[#0b0d11]/90 via-75% to-transparent px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-24"><div className="mx-auto max-w-2xl space-y-4"><h1 className="text-5xl font-bold leading-tight">Sổ Tập</h1><p className="max-w-sm text-lg">{BUILTIN.length} bài tập gym và boxing có hình chuyển động, {EQ_COUNT} loại dụng cụ. Dữ liệu nằm trên máy bạn và xuất được bất cứ lúc nào.</p>
      <ul className="space-y-1">{['Toàn bộ bằng tiếng Việt', 'Không cần mạng, không cần tài khoản'].map(t => <li key={t} className="flex items-center gap-2"><Check size={20} className="shrink-0 text-[#ffc61a]" />{t}</li>)}<li><Link to="/nhap-csv" className="flex min-h-12 items-center gap-2"><Check size={20} className="shrink-0 text-[#ffc61a]" /><span className="underline">Nhập được dữ liệu từ Strong hoặc Hevy</span></Link></li></ul><Btn v="primary" className="w-full !min-h-14 text-lg" onClick={() => go(1)}>Bắt đầu</Btn></div></div></Cover>
  return <main className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 pt-[env(safe-area-inset-top)]">
    <div className="flex items-center gap-2 py-2"><IconBtn label="Quay lại" className="-ml-3" onClick={() => go(step - 1)}><ChevronLeft /></IconBtn><div className="flex flex-1 gap-1.5" role="img" aria-label={`Bước ${step} trên 5`}>{[1, 2, 3, 4, 5].map(i => <span key={i} className={`h-1.5 flex-1 rounded ${i <= step ? 'bg-accent' : 'bg-line'}`} />)}</div></div>
    <h1 className="mb-4 mt-2 text-2xl font-bold">{TITLES[step]}</h1>
    <div className="flex-1 space-y-3 pb-4">
      {step === 1 && (Object.entries(GOALS) as [Goal, string][]).map(([k, t]) => <Opt key={k} on={goal === k} t={t} d={GOAL_D[k]} onClick={() => setGoal(k)} />)}
      {step === 2 && ([1, 2, 3] as Difficulty[]).map(k => <Opt key={k} on={level === k} t={LEVELS[k]} d={LEVEL_D[k]} onClick={() => { setLevel(k); setPid(null) }} />)}
      {step === 3 && [2, 3, 4, 5, 6].map(k => <Opt key={k} on={days === k} t={`${k} buổi`} onClick={() => { setDays(k); setPid(null) }} />)}
      {step === 4 && <>{GYM_PRESETS.map(p => <Opt key={p.key} on={!edited && preset === p.key} t={p.name} d={p.desc} onClick={() => { setPreset(p.key); setCustom(null); setPid(null) }} />)}{edited && <p className="rounded-2xl border-2 border-accent bg-surface px-4 py-3"><b className="font-semibold">Tùy chỉnh</b><span className="block text-sm text-ink2">Theo danh sách bạn đã chọn bên dưới. Bấm một mẫu ở trên để bỏ chỉnh sửa.</span></p>}<details className="rounded-2xl bg-surface px-4"><summary className="flex min-h-14 cursor-pointer items-center font-medium">Chỉnh từng dụng cụ (đã chọn {gym.equipment.length}/{EQ_COUNT})</summary><div className="pb-4"><EquipmentPicker value={gym.equipment} onChange={v => { setCustom(v); setPid(null) }} /></div></details></>}
      {step === 5 && <><p className="text-ink2">{rec.reason}</p>{[...PROGRAMS].sort((a, b) => Number(b.id === rec.id) - Number(a.id === rec.id) || part(b) - part(a)).map(p => <Opt key={p.id} on={chosen === p.id} t={p.id === rec.id ? `${p.name} (đề xuất)` : p.name} d={`${p.desc} ${fit(p).ok === fit(p).total ? 'Hợp với dụng cụ của bạn.' : `Dụng cụ của bạn tập được ${fit(p).ok}/${fit(p).total} bài, các bài còn lại app sẽ thay.`}`} onClick={() => setPid(p.id)} />)}<Safety /></>}
    </div>
    <div className="sticky bottom-0 bg-bg pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2"><Btn v="primary" className="w-full !min-h-14 text-lg" onClick={() => (step < 5 ? go(step + 1) : void done())}>{step < 5 ? 'Tiếp tục' : 'Dùng giáo án này'}</Btn></div>
  </main>
}
