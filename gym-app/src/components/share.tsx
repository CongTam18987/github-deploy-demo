import { useEffect, useState } from 'react'
import { Copy, Download, Share2 } from 'lucide-react'
import type { Program, Workout } from '../types'
import { useStore } from '../lib/store'
import { dayKey } from '../lib/logic'
import { downloadBlob } from '../lib/backup'
import { programLink, workoutImage } from '../lib/share'
import { Btn, Sheet, toast } from './ui'

const quiet = (e: unknown) => { if ((e as Error)?.name !== 'AbortError') toast('Không mở được bảng chia sẻ của máy. Hãy tải hoặc sao chép.') }
export function ShareWorkout({ w, open, onClose }: { w: Workout; open: boolean; onClose: () => void }) {
  const { prs, settings: { unit } } = useStore(), [img, setImg] = useState<{ url: string; file: File } | null>(null), [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return; let url = '', dead = false; setErr('')
    workoutImage(w, prs.events.filter(x => x.workoutId === w.id), unit).then(b => { if (dead) return; url = URL.createObjectURL(b); setImg({ url, file: new File([b], `so-tap-${dayKey(w.startedAt)}.png`, { type: 'image/png' }) }) }, e => setErr((e as Error).message))
    return () => { dead = true; setImg(null); if (url) URL.revokeObjectURL(url) }
  }, [open, w, unit])
  const can = !!img && !!navigator.canShare?.({ files: [img.file] })
  return <Sheet open={open} onClose={onClose} title="Chia sẻ buổi tập">{err ? <p role="alert" className="text-bad">{err}</p> : img ? <img src={img.url} alt={`Ảnh tóm tắt ${w.name}`} className="mx-auto max-h-[52dvh] rounded-xl" /> : <p className="grid h-[52dvh] place-items-center text-ink2">Đang vẽ ảnh…</p>}
    <p className="text-sm text-ink2">Ảnh được vẽ ngay trên máy, không có tên bạn, cân nặng hay số đo cơ thể.</p>
    {can && <Btn v="primary" className="w-full !min-h-14" onClick={() => void navigator.share({ files: [img!.file], title: w.name }).catch(quiet)}><Share2 size={20} />Gửi ảnh</Btn>}
    <Btn v={can ? 'secondary' : 'primary'} className="w-full" disabled={!img} onClick={() => { downloadBlob(img!.file.name, img!.file); toast('Đã tải ảnh về máy.') }}><Download size={18} />Tải ảnh về</Btn></Sheet>
}
export function ShareProgram({ p, open, onClose }: { p: Program; open: boolean; onClose: () => void }) {
  const [url, setUrl] = useState(''), [err, setErr] = useState('')
  useEffect(() => { if (!open) return; let dead = false; setUrl(''); setErr(''); programLink(p).then(u => { if (!dead) setUrl(u) }, () => setErr('Không tạo được link. Hãy thử lại.')); return () => { dead = true } }, [open, p])
  return <Sheet open={open} onClose={onClose} title="Chia sẻ giáo án"><p>Người nhận mở link để xem trước rồi bấm nhập. Họ không cần tài khoản.</p>{err ? <p role="alert" className="text-bad">{err}</p> : <input className="field" readOnly aria-label="Link giáo án" value={url} onFocus={e => e.currentTarget.select()} />}
    <p className="text-sm text-ink2">Link chứa tên, mô tả, các bài trong giáo án và bài tự tạo đi kèm. Lịch sử tập, ghi chú và số đo không có trong link.</p>
    {!!navigator.share && <Btn v="primary" className="w-full !min-h-14" disabled={!url} onClick={() => void navigator.share({ title: `Giáo án ${p.name}`, url }).catch(quiet)}><Share2 size={20} />Gửi link</Btn>}
    <Btn className="w-full" disabled={!url} onClick={() => navigator.clipboard.writeText(url).then(() => toast('Đã sao chép link.'), () => toast('Trình duyệt chặn sao chép. Hãy bấm vào ô link rồi tự chép.'))}><Copy size={18} />Sao chép link</Btn></Sheet>
}
