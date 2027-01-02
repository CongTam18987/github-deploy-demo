import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BarChart3, CalendarCheck, ClipboardList, Dumbbell, Settings as Cog } from 'lucide-react'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/barlow-condensed/600.css'
import './index.css'
import { seed } from './lib/db'
import { StoreProvider, useStore } from './lib/store'
import { Btn, clearToast, Toaster } from './components/ui'
import { cancelBeep, notifyRest, scheduleBeep, vibrate } from './lib/device'
import Onboarding from './pages/Onboarding'
import Today from './pages/Today'
import { Library, ExerciseDetail, CustomForm, EquipmentDetail } from './pages/Library'
import { ImportProgram, Programs, ProgramDetail, ProgramEditor } from './pages/Programs'
import Session from './pages/Session'
import { Progress, WorkoutDetail } from './pages/Progress'
import { SettingsPage, GymEditor, ImportCSV, About } from './pages/Settings'
import Tools from './pages/Tools'
import { Boxing, ComboDetail, RoundTimer } from './pages/Boxing'

const TABS = [['/', 'Hôm nay', CalendarCheck], ['/bai-tap', 'Bài tập', Dumbbell], ['/giao-an', 'Giáo án', ClipboardList], ['/tien-do', 'Tiến độ', BarChart3], ['/cai-dat', 'Cài đặt', Cog]] as const
function Nav() {
  return <nav aria-label="Mục chính" className="pad-bar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-nav pb-[env(safe-area-inset-bottom)]"><div className="mx-auto grid max-w-2xl grid-cols-5">{TABS.map(([to, t, I]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${isActive ? 'text-ink' : 'text-ink2'}`}>{({ isActive }) => <><span className={`rounded-full px-4 py-0.5 ${isActive ? 'bg-accent text-onaccent' : ''}`}><I size={22} /></span>{t}</>}</NavLink>)}</div></nav>
}
function Shell() {
  const { settings: s, active } = useStore(), { pathname } = useLocation()
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const f = () => { const d = s.theme === 'dark' || (s.theme === 'system' && mq.matches); document.documentElement.dataset.theme = d ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', d ? '#101318' : '#eceff2') }
    f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f)
  }, [s.theme])
  useEffect(() => { window.scrollTo(0, 0); clearToast() }, [pathname, s.onboarded])
  // Hẹn giờ nghỉ chạy ở mọi trang, không chỉ trang tập
  const end = active?.restEndsAt ?? null
  useEffect(() => {
    cancelBeep(); if (!end || end <= Date.now()) return
    if (s.sound) scheduleBeep(end - Date.now())
    const h = setTimeout(() => { if (s.vibrate) vibrate([200, 100, 200]); if (s.restNotify) notifyRest() }, end - Date.now())
    return () => clearTimeout(h)
  }, [end, s.sound, s.vibrate, s.restNotify])
  // Link giáo án và trang nhập CSV mở được ngay cả khi chưa làm quen xong
  if (!s.onboarded) return pathname === '/giao-an/nhap' ? <ImportProgram /> : pathname === '/nhap-csv' ? <ImportCSV /> : <Onboarding />
  return <>
    <Routes>
      <Route path="/" element={<Today />} /><Route path="/bai-tap" element={<Library />} /><Route path="/bai-tap/tao" element={<CustomForm />} /><Route path="/bai-tap/:id/sua" element={<CustomForm />} /><Route path="/bai-tap/:id" element={<ExerciseDetail />} />
      <Route path="/dung-cu/:id" element={<EquipmentDetail />} /><Route path="/giao-an" element={<Programs />} /><Route path="/giao-an/nhap" element={<ImportProgram />} /><Route path="/giao-an/:id" element={<ProgramDetail />} /><Route path="/giao-an/:id/sua" element={<ProgramEditor />} />
      <Route path="/tap" element={<Session />} /><Route path="/tien-do" element={<Progress />} /><Route path="/buoi/:id" element={<WorkoutDetail />} />
      <Route path="/cai-dat" element={<SettingsPage />} /><Route path="/phong-gym/:id" element={<GymEditor />} /><Route path="/nhap-csv" element={<ImportCSV />} /><Route path="/gioi-thieu" element={<About />} /><Route path="/boxing" element={<Boxing />} /><Route path="/boxing/combo/:id" element={<ComboDetail />} /><Route path="/dong-ho/:id" element={<RoundTimer />} /><Route path="/cong-cu" element={<Tools />} /><Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {pathname !== '/tap' && !pathname.startsWith('/dong-ho/') && <Nav />}
  </>
}
function App() {
  const [st, set] = useState<string>('load')
  useEffect(() => { seed().then(() => set('ok'), e => set(String(e?.message ?? e))); void navigator.storage?.persist?.() }, [])
  const loading = <div className="grid min-h-dvh place-items-center text-ink2">Đang mở sổ tập…</div>
  if (st === 'load') return loading
  if (st !== 'ok') return <div className="mx-auto max-w-md space-y-4 p-6"><h1 className="text-2xl font-bold">Không mở được bộ nhớ của app</h1><p>Trình duyệt đang chặn IndexedDB, thường gặp ở chế độ ẩn danh. Hãy mở app ở cửa sổ thường rồi thử lại.</p><p className="text-sm text-ink2">{st}</p><Btn v="primary" onClick={() => location.reload()}>Thử lại</Btn></div>
  return <StoreProvider loading={loading}><HashRouter><Shell /></HashRouter></StoreProvider>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /><Toaster /></StrictMode>)
