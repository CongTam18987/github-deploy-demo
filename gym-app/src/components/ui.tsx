import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Minus, Plus, X } from 'lucide-react'

type V = 'primary' | 'secondary' | 'ghost' | 'danger'
const VS: Record<V, string> = { primary: 'bg-accent text-onaccent font-semibold', secondary: 'bg-surface2 text-ink font-medium', ghost: 'text-link font-medium', danger: 'bg-badbg text-bad font-semibold' }
export function Btn({ v = 'secondary', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { v?: V }) {
  return <button type="button" {...p} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-2 text-center leading-tight active:opacity-75 disabled:opacity-45 ${VS[v]} ${className}`} />
}
export function IconBtn({ label, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className={`inline-flex size-12 shrink-0 items-center justify-center rounded-xl active:bg-surface2 disabled:opacity-35 ${className}`} />
}
export const Card = ({ className = '', children }: { className?: string; children: ReactNode }) => <section className={`rounded-2xl bg-surface p-4 ${className}`}>{children}</section>
export const H2 = ({ children, right }: { children: ReactNode; right?: ReactNode }) => <div className="mb-2 flex min-h-8 items-center justify-between gap-2"><h2 className="text-lg font-semibold leading-snug">{children}</h2>{right}</div>
export function Chip({ on, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean }) {
  return <button type="button" aria-pressed={!!on} {...p} className={`min-h-12 shrink-0 rounded-full border px-4 text-sm font-medium ${on ? 'border-ink bg-ink text-bg' : 'border-edge bg-surface text-ink'}`}>{children}</button>
}
export const Tag = ({ children, tone = '' }: { children: ReactNode; tone?: 'good' | 'bad' | 'accent' | '' }) => <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-medium ${tone === 'good' ? 'bg-goodbg text-good' : tone === 'bad' ? 'bg-badbg text-bad' : tone === 'accent' ? 'bg-accent text-onaccent' : 'bg-surface2 text-ink'}`}>{children}</span>
/** `home`: trang danh sách để quay về khi mở thẳng bằng link, lúc chưa có trang trước trong app */
export function Page({ title, back, home = '/', right, children }: { title: string; home?: string; back?: boolean | string; right?: ReactNode; children: ReactNode }) {
  const nav = useNavigate()
  useEffect(() => { document.title = `${title} · Sổ Tập` }, [title])
  return <main className="mx-auto w-full max-w-2xl px-4 pb-32 pt-[env(safe-area-inset-top)]">
    <header className="flex min-h-16 items-center gap-1 py-2">
      {back && <IconBtn label="Quay lại" className="-ml-3" onClick={() => (typeof back === 'string' ? nav(back) : window.history.state?.idx > 0 ? nav(-1) : nav(home, { replace: true }))}><ChevronLeft /></IconBtn>}
      <h1 className="min-w-0 flex-1 text-2xl font-bold leading-tight">{title}</h1>{right}
    </header>
    <div className="space-y-4">{children}</div>
  </main>
}
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  useEffect(() => { if (!open) return; const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o } }, [open])
  if (!open) return null
  return <dialog ref={ref} aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === ref.current) onClose() }}
    className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[88dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl bg-surface text-ink backdrop:bg-black/55 motion-safe:animate-[up_.18s_ease-out]">
    <div className="sticky top-0 z-10 flex items-center justify-between bg-surface pl-4 pr-1 pt-1"><h2 id={id} className="text-lg font-semibold">{title}</h2><IconBtn label="Đóng" onClick={onClose}><X /></IconBtn></div>
    <div className="space-y-4 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-1">{children}</div>
  </dialog>
}
export function Confirm({ open, title, body, ok, danger, onOk, onClose }: { open: boolean; title: string; body: ReactNode; ok: string; danger?: boolean; onOk: () => void; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title={title}><div className="text-ink2">{body}</div><div className="grid grid-cols-2 gap-3"><Btn onClick={onClose}>Giữ nguyên</Btn><Btn v={danger ? 'danger' : 'primary'} onClick={() => { onOk(); onClose() }}>{ok}</Btn></div></Sheet>
}
/** Ô số cho phép gõ dấu phẩy thập phân kiểu Việt Nam. */
export function NumInput({ value, onChange, label, className = '', step, placeholder, max = 9999 }: { value: number | null; onChange: (v: number | null) => void; label: string; className?: string; step?: number; placeholder?: string; max?: number }) {
  const [t, setT] = useState<string | null>(null)
  const show = value == null ? '' : String(Math.round(value * 100) / 100).replace('.', ',')
  return <input aria-label={label} inputMode={step === 1 ? 'numeric' : 'decimal'} placeholder={placeholder} value={t ?? show}
    onFocus={e => { setT(show); const el = e.currentTarget; requestAnimationFrame(() => el.select()) }}
    onChange={e => { const s = e.target.value.replace(/[^\d.,]/g, ''); setT(s); if (!s) return onChange(null); const n = Number(s.replace(',', '.')); if (Number.isFinite(n)) onChange(Math.min(max, step === 1 ? Math.round(n) : n)) }}
    onBlur={() => setT(null)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
    className={`num min-h-12 w-full min-w-0 rounded-lg border border-edge bg-surface text-center text-xl ${className}`} />
}
export function Stepper({ value, onChange, step, label, min = 0, max = 9999, unit }: { value: number; onChange: (v: number) => void; step: number; label: string; min?: number; max?: number; unit?: string }) {
  const c = (v: number) => onChange(Math.round(Math.min(max, Math.max(min, v)) * 100) / 100)
  return <div><div className="mb-1 text-sm text-ink2">{label}{unit && `, ${unit}`}</div><div className="grid grid-cols-[48px_1fr_48px] items-center rounded-xl bg-surface2">
    <IconBtn label={`Giảm ${label}`} disabled={value <= min} onClick={() => c(value - step)}><Minus /></IconBtn>
    <NumInput label={label} value={value} step={step} max={max} onChange={v => v != null && onChange(Math.max(0, v))} className="!border-0 !bg-transparent !px-0 !text-2xl" />
    <IconBtn label={`Tăng ${label}`} disabled={value >= max} onClick={() => c(value + step)}><Plus /></IconBtn></div></div>
}
export const Err = ({ children }: { children?: string }) => (children ? <span role="alert" className="mt-1 block text-sm font-medium text-bad">{children}</span> : null)
export const Field = ({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) => <div><label className="block"><span className="mb-1 block text-sm font-medium">{label}</span>{children}{hint && !error && <span className="mt-1 block text-sm text-ink2">{hint}</span>}</label><Err>{error}</Err></div>
export function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-14 w-full items-center justify-between gap-4 text-left"><span><span className="block font-medium">{label}</span>{hint && <span className="block text-sm text-ink2">{hint}</span>}</span>
    <span className={`relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors ${on ? 'border-good bg-good' : 'border-edge bg-surface2'}`}><span className={`absolute top-0.5 size-6 rounded-full transition-[left] ${on ? 'left-7 bg-surface' : 'left-0.5 bg-edge'}`} /></span></button>
}
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div role="group" aria-label={label} className="grid rounded-xl bg-surface2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>{options.map(([k, t]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`min-h-12 rounded-lg px-1 text-sm font-medium leading-tight ${value === k ? 'bg-surface text-ink shadow-sm' : 'text-ink2'}`}>{t}</button>)}</div>
}
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="rounded-2xl border border-dashed border-edge p-6 text-center"><p className="font-semibold">{title}</p><div className="mt-1 text-ink2">{children}</div></div>

// Toast
type T = { id: number; text: string; action?: { label: string; fn: () => void } }
let push: (t: Omit<T, 'id'>) => void = () => {}
export const toast = (text: string, action?: T['action']) => push({ text, action })
/** Đổi trang thì tắt thông báo cũ; thông báo vừa bật cùng lúc chuyển trang vẫn hiện */
export const clearToast = () => drop()
let drop: () => void = () => {}
export function Toaster() {
  const [t, setT] = useState<T | null>(null)
  useEffect(() => { let h = 0; push = x => { clearTimeout(h); setT({ ...x, id: Date.now() }); h = window.setTimeout(() => setT(null), x.action ? 7000 : 3500) }; drop = () => setT(c => (c && Date.now() - c.id > 800 ? null : c)); return () => clearTimeout(h) }, [])
  return <div aria-live="polite" style={{ bottom: `calc(${location.hash.startsWith('#/tap') ? 160 : 80}px + env(safe-area-inset-bottom))` }} className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4">{t && <div key={t.id} className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-xl bg-ink px-4 py-1 text-bg shadow-lg motion-safe:animate-[up_.18s_ease-out]"><span className="py-2 text-sm">{t.text}</span>{t.action && <button className="min-h-12 shrink-0 px-2 font-semibold underline" onClick={() => { t.action!.fn(); setT(null) }}>{t.action.label}</button>}</div>}</div>
}
