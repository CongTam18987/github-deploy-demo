// Các luồng sâu hơn: tăng tạ, superset, hết giờ nghỉ, giảm tải, đổi phòng gym, dò nút chết. Chạy trên bản build.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4174, URL = `http://localhost:${PORT}/`
const srv = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break } catch { /* chờ máy chủ */ } await new Promise(r => setTimeout(r, 200)) }
const b = await chromium.launch(); let pass = 0; const fails = []
const ok = (c, t, x = '') => { if (c) pass++; else fails.push(`${t} ${x}`); console.log(c ? '  ✓' : '  ✗', t, c ? '' : x) }
const idbFn = t => new Promise(res => indexedDB.databases().then(l => { const r = indexedDB.open(l.find(d => !d.name.startsWith('workbox')).name); r.onsuccess = () => { const q = r.result.transaction(t).objectStore(t).getAll(); q.onsuccess = () => { r.result.close(); res(q.result) } } }))
async function fresh({ level = 'Trung cấp', clock = false, still = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, locale: 'vi-VN', serviceWorkers: 'block', reducedMotion: still ? 'reduce' : 'no-preference' }), p = await ctx.newPage(); p.setDefaultTimeout(5000); p.errs = []
  p.on('pageerror', e => p.errs.push(String(e))); p.on('console', m => m.type() === 'error' && p.errs.push(m.text()))
  if (clock) await p.clock.install()
  await p.addInitScript(() => { window.__osc = 0; window.__vib = 0; const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.__osc++; return o.call(this) }; navigator.vibrate = () => { window.__vib++; return true } })
  p.b = (n, o = {}) => p.getByRole('button', { name: n, ...o }); p.idb = t => p.evaluate(idbFn, t); p.go = async h => { await p.goto(URL + '#' + h); await p.waitForTimeout(150) }
  await p.goto(URL); await p.b('Bắt đầu').tap(); await p.b('Tiếp tục').tap(); await p.b(new RegExp('^' + level)).tap(); for (let i = 0; i < 3; i++) await p.b('Tiếp tục').tap(); await p.b('Dùng giáo án này').tap(); await p.b('Bắt đầu buổi tập').waitFor()
  p.active = async () => (await p.idb('workouts')).find(w => w.status === 'active'); p.w = () => p.waitForTimeout(150)
  return p
}
const jobs = {
  async 'Tăng tạ, superset, giờ nghỉ, kỷ lục'() {
    const p = await fresh({ clock: true }); await p.go('/cai-dat'); await p.getByRole('switch', { name: /Tự thêm khởi động/ }).tap()
    await p.go('/giao-an'); await p.b('Tạo mới').tap(); for (const t of ['đẩy ngực tạ đòn ghế phẳng', 'chèo cáp ngồi tay hẹp']) { await p.b('Thêm bài tập').tap(); await p.locator('dialog[open]').getByLabel('Tìm bài tập').fill(t); await p.w(); await p.locator('dialog[open] .divide-y button').first().tap(); await p.w() }
    await p.b('Ghép superset với bài dưới').first().tap(); await p.w(); await p.b('Quay lại').tap(); await p.b('Theo giáo án này').tap(); await p.w()
    await p.b('Tập buổi này').tap(); await p.b(/Xong hiệp/).waitFor(); let w = await p.active(); const [A, B] = w.entries.map(e => e.exerciseId); ok(w.entries.length === 2 && w.entries[0].supersetId === w.entries[1].supersetId, 'buổi có superset')
    await p.getByRole('textbox', { name: 'Tạ' }).fill('102,5'); await p.getByRole('textbox', { name: 'Số lần' }).fill(String(w.entries[0].repMax)); await p.w()
    ok(await p.getByRole('textbox', { name: 'Tạ' }).evaluate(e => e.scrollWidth <= e.clientWidth), 'ô tạ hiện đủ "102,5"')
    w = await p.active(); ok(w.entries[0].sets.every(s => s.kg === 102.5 && s.reps === w.entries[0].repMax), 'sửa hiệp 1 thì các hiệp sau đổi theo', JSON.stringify([w.entries[0].repMax, w.entries[0].sets.map(s => [s.type, s.kg, s.reps]), (await p.idb('settings'))[0].autoWarmup]))
    await p.b(/Xong hiệp/).tap(); await p.w(); w = await p.active(); ok(await p.getByText('bài 2/2').count() === 1 && !w.restEndsAt, 'superset: sang bài B, chưa nghỉ')
    await p.b(/Xong hiệp/).tap(); await p.w(); w = await p.active(); ok(await p.getByText('bài 1/2').count() === 1 && w.restEndsAt > 0, 'superset: xong vòng thì nghỉ')
    const [o0, v0] = await p.evaluate(() => [window.__osc, window.__vib]); ok(o0 >= 3, 'đã hẹn âm báo'); await p.clock.fastForward(w.restTotal + 500); await p.w(); ok(await p.getByText('Hết giờ nghỉ, tập tiếp').count() === 1, 'báo hết giờ nghỉ'); ok(await p.evaluate(() => window.__vib) > v0, 'rung khi hết giờ')
    for (let i = 0; i < 12 && !(await p.b('Hoàn thành buổi tập').count()); i++) { await p.b(/Xong hiệp/).tap(); await p.w() }
    await p.b('Hoàn thành buổi tập').tap(); await p.b('Lưu buổi tập').tap(); await p.getByText('Đã lưu buổi tập').waitFor(); ok(await p.getByText(/105 kg/).count() === 0, 'mới một buổi đạt thì chưa giục tăng')
    await p.clock.fastForward(2 * 864e5); await p.go('/'); await p.b('Bắt đầu buổi tập').tap(); await p.b(/Xong hiệp/).waitFor(); w = await p.active()
    ok(w.entries[0].exerciseId === A && w.entries[0].sets[0].kg === 102.5 && w.entries[1].exerciseId === B, 'buổi sau điền sẵn mức cũ'); ok(await p.getByText(/^Lần trước 102,5 kg/).count() === 1, 'hiện mức lần trước')
    for (let i = 0; i < 14 && !(await p.b('Hoàn thành buổi tập').count()); i++) { await p.b(/Xong hiệp/).tap(); await p.w() }
    await p.b('Hoàn thành buổi tập').tap(); await p.b('Lưu buổi tập').tap(); await p.getByText('Đã lưu buổi tập').waitFor(); ok(await p.getByText(/105 kg/).count() > 0, 'hai buổi liền đạt thì gợi ý 105 kg')
    await p.clock.fastForward(2 * 864e5); await p.go('/'); await p.b('Bắt đầu buổi tập').tap(); await p.b(/Xong hiệp/).waitFor()
    await p.b('Áp dụng').tap(); await p.w(); w = await p.active(); ok(w.entries[0].sets.every(s => s.kg === 105) && w.entries[0].sets[0].reps === w.entries[0].repMin, 'áp dụng +2,5 kg thân trên, về số lần thấp')
    await p.b(/Xong hiệp/).tap(); await p.w(); ok(await p.getByText(/^Kỷ lục mới/).count() === 1, 'báo kỷ lục mới'); await p.b('Bài trước').tap().catch(() => {}); await p.b(/Thêm \d hiệp khởi động/).count()
    await p.b('Kết thúc').tap(); await p.b('Hủy buổi tập').tap(); await p.w(); await p.b('Hủy buổi', { exact: true }).tap(); await p.w(); ok(!(await p.active()) && (await p.idb('workouts')).length === 2, 'hủy buổi không đụng lịch sử'); ok(!p.errs.length, 'không lỗi console', p.errs.join())
  },
  async 'Giảm tải và phòng gym không dụng cụ'() {
    const p = await fresh(), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], f = d => `"${d.getDate()} ${M[d.getMonth()]} ${d.getFullYear()}, 18:00"`
    const rows = []; for (let d = 1; d < 49; d += 2) { const t = f(new Date(Date.now() - d * 864e5)); for (let i = 0; i < 3; i++) rows.push(`"Ngực",${t},${t},"","Bench Press (Barbell)",,"",${i},"normal",60,8,,,8`) }
    await p.go('/nhap-csv'); await p.locator('input[type=file]').setInputFiles({ name: 'h.csv', mimeType: 'text/csv', buffer: Buffer.from('"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n' + rows.join('\n')) }); await p.b(/^Nhập 24 buổi/).tap(); await p.getByText('Chuỗi tuần').waitFor()
    const streak = await p.locator('div:has(> div:text-is("Chuỗi tuần")) > .num').innerText(); ok(+streak >= 7, `chuỗi ${streak} tuần`)
    await p.go('/'); await p.b('Giảm tải 7 ngày').tap(); await p.w();
    await p.b('Bắt đầu buổi tập').tap(); await p.b(/Xong hiệp/).waitFor(); let w = await p.active(), prog = (await p.idb('programs')).find(x => x.id === w.programId), day = prog.days.find(d => d.id === w.dayId); const n = w.entries.filter(e => e.section === 'main').reduce((a, e) => a + e.sets.length, 0), full = day.items.reduce((a, i) => a + i.sets, 0); ok(w.deload && n < full, `giảm tải: ${n}/${full} hiệp`)
    await p.b('Kết thúc').tap(); await p.b('Hủy buổi tập').tap(); await p.w(); await p.b('Hủy buổi', { exact: true }).tap(); await p.w()
    await p.go('/cai-dat'); await p.b('Thêm', { exact: true }).tap(); await p.getByLabel('Điền nhanh theo mẫu').selectOption('none'); await p.w(); await p.b('Dùng phòng gym này').tap(); await p.w(); await p.go('/'); await p.b('Bắt đầu buổi tập').tap(); await p.b(/Xong hiệp/).waitFor(); w = await p.active()
    const g = (await p.idb('gyms')).find(x => x.id === w.gymId); await p.go('/giao-an/' + w.programId); ok(g.equipment.length === 0 && w.entries.some(e => e.replacedFrom), 'tự thay bài theo phòng gym không dụng cụ'); const miss = await p.getByText(/^Thiếu dụng cụ/).count(); ok(miss > 0, 'giáo án báo bài thiếu dụng cụ'); ok(!p.errs.length, 'không lỗi console', p.errs.join())
  },
}
// Dò nút chết: bấm từng nút trên từng trang, mỗi lần bấm phải làm màn hình, địa chỉ hoặc dữ liệu đổi, hoặc tải tệp
const PAGES = [['/', '/tap', '/cai-dat', '/gioi-thieu'], ['/bai-tap', '/bai-tap?tab=equip', '/bai-tap/bench-press', '/dung-cu/barbell', '/cong-cu'], ['/giao-an', '/giao-an/PROG', '/giao-an/PROG/sua'], ['/tien-do', '/tien-do?tab=muscle', '/tien-do?tab=body', '/phong-gym/gym-default', '/bai-tap/tao', '/nhap-csv']]
PAGES.forEach((list, k) => { jobs[`Dò nút chết ${k + 1}`] = async () => {
  const p = await fresh({ still: true }), dead = [], T = ['settings', 'favorites', 'gyms', 'programs', 'workouts', 'body', 'recovery']; let n = 0, dl = 0; p.on('download', () => dl++); p.on('filechooser', () => dl++)
  await p.b('Bắt đầu buổi tập').tap(); await p.b(/Xong hiệp/).waitFor(); const pid = (await p.active()).programId
  const state = async () => await p.evaluate(() => location.href + document.body.innerHTML.replace(/\d+:\d\d/g, '') + document.querySelectorAll('dialog[open]').length) + JSON.stringify(await Promise.all(T.map(p.idb))) + dl
  for (const h0 of list) { const h = h0.replace('PROG', pid); await p.goto('about:blank'); await p.go(h); await p.waitForTimeout(250)
    const sel = 'button:not([disabled]), summary', total = Math.min(await p.locator(sel).count(), 34)
    for (let i = 0; i < total; i++) {
      const el = p.locator(sel).nth(i); if (!(await el.count())) break; if (!(await el.isVisible())) continue
      const label = await el.evaluate(e => e.getAttribute('aria-label') ?? e.textContent); if (/^Kéo để đổi|Xóa tất cả/.test(label)) continue
      if (await el.evaluate(e => e.getAttribute('aria-pressed') === 'true' && !!e.closest('[role=group]'))) continue // đang chọn sẵn
      if (await el.evaluate(e => e.getAttribute('aria-pressed') === 'true') && h0.endsWith('/sua')) continue
      const a = await state(); await el.click({ timeout: 3000 }).catch(e => dead.push(`${h0} không bấm được ${label}: ${e.message.split('\n')[0]}`)); let moved = false; for (let t = 0; t < 8 && !moved; t++) { await p.waitForTimeout(40); moved = (await state()) !== a }
      n++; if (!moved) dead.push(`${h0} → "${label}"`)
      await p.goto('about:blank'); if (h0 === '/tap' || !(await p.goto(URL).then(() => p.waitForTimeout(80)).then(() => p.active()))) { /* buổi tập có thể đã đổi, không sao */ } await p.go(h)
    } }
  ok(!dead.length, `${n} nút đều có tác dụng (${list.join(', ')})`, dead.join(' | ')); ok(!p.errs.length, 'không lỗi console', [...new Set(p.errs)].join().slice(0, 300))
} })
await Promise.all(Object.entries(jobs).map(async ([t, f]) => { try { await f(); console.log('xong:', t) } catch (e) { fails.push(`${t}: ${String(e.stack).split('\n').filter(l => /Error|waiting|more\.mjs/.test(l)).slice(0, 4).join(' ')}`); console.log('DỪNG', t) } }))
await b.close(); srv.kill(); console.log(`\n${pass} đạt, ${fails.length} lỗi`); if (fails.length) { console.log(fails.map(f => ' - ' + f).join('\n')); process.exit(1) }
