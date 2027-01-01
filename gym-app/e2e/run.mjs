// Kiểm thử đầu-cuối trên bản build. Chạy: npm run build && npm run e2e
// Cần Playwright và Chromium trên máy. SHOTS=thư-mục để lưu ảnh chụp màn hình.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4173, URL = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const srv = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break } catch { /* chờ máy chủ */ } await new Promise(r => setTimeout(r, 200)) }
const b = await chromium.launch()
let pass = 0; const fails = [], errors = []
const ok = (c, t, x = '') => { if (c) { pass++; console.log('  ✓', t) } else { fails.push(t + (x !== '' ? ` (${x})` : '')); console.log('  ✗', t, x) } }
const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'vi-VN', acceptDownloads: true })
const p = await ctx.newPage()
p.setDefaultTimeout(6000)
p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.on('pageerror', e => errors.push(String(e)))
const btn = (n, o = {}) => p.getByRole('button', { name: n, ...o }), go = async h => { await p.goto(URL + '#' + h); await p.waitForTimeout(250) }
/** Đọc thẳng IndexedDB để so với những gì màn hình hiện */
const idb = (table) => p.evaluate(t => new Promise((res, rej) => { indexedDB.databases().then(l => { const r = indexedDB.open(l.find(d => !d.name.startsWith('workbox')).name); r.onsuccess = () => { const q = r.result.transaction(t).objectStore(t).getAll(); q.onsuccess = () => { r.result.close(); res(q.result) }; q.onerror = () => rej(q.error) } }) }), table)
/** Tràn ngang, vùng chạm dưới 48px, tương phản chữ dưới WCAG AA */
const audit = async name => {
  const r = await p.evaluate(() => {
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1
    const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
    const over = (a, z) => [0, 1, 2].map(i => a[i] * a[3] + z[i] * (1 - a[3])), L = c => { const [x, y, z] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * x + 0.7152 * y + 0.0722 * z }
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && e.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }) }
    const top = document.querySelector('dialog[open]') ?? document.body, small = [], low = []
    for (const e of top.querySelectorAll('button,a[href],select,input:not([type=file]):not(.sr-only),textarea,summary')) { if (!vis(e) || e.closest('svg')) continue; const r = (e.closest('label') ?? e).getBoundingClientRect(); if (r.height < 47.5 || r.width < (e.tagName === 'INPUT' ? 40 : 47.5)) small.push(`${(e.getAttribute('aria-label') ?? e.textContent).slice(0, 30)} ${Math.round(r.width)}×${Math.round(r.height)}`) }
    const w = document.createTreeWalker(top, NodeFilter.SHOW_TEXT); let n
    while ((n = w.nextNode())) {
      const e = n.parentElement; if (!n.textContent.trim() || !vis(e) || e.closest('.sr-only,option,:disabled,svg')) continue
      const st = [], s = getComputedStyle(e); let q = e, img = false
      for (; q; q = q.parentElement) { const g = getComputedStyle(q); if (g.backgroundImage !== 'none' || q.querySelector(':scope > img')) { img = true; break } const c = rgba(g.backgroundColor); st.push(c); if (c[3] > 0.99) break }
      if (img) continue
      let bg = [255, 255, 255]; for (const c of st.reverse()) bg = over(c, bg)
      const a = L(over(rgba(s.color), bg)), z = L(bg), cr = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05), px = parseFloat(s.fontSize), big = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700)
      if (cr < (big ? 3 : 4.5)) low.push(`"${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}`)
    }
    return { over: document.documentElement.scrollWidth - innerWidth, small: [...new Set(small)], low: [...new Set(low)] }
  })
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: !(await p.locator('dialog[open]').count()) })
  ok(r.over <= 0 && !r.small.length && !r.low.length, `giao diện ${name}: không tràn, vùng chạm ≥48px, tương phản AA`, JSON.stringify(r).slice(0, 500))
}
const step = async (t, f) => { console.log(`\n${t}`); try { await f() } catch (e) { fails.push(`${t}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`); console.log('  ✗ DỪNG', e.message.split('\n').slice(0, 4).join('\n')); if (SHOTS) await p.screenshot({ path: `${SHOTS}/loi-${fails.length}.png` }).catch(() => {}) } }

await step('1. Mở lần đầu → chọn giáo án', async () => {
  await p.goto(URL); await btn('Bắt đầu').waitFor(); await audit('01-chao')
  await btn('Bắt đầu').tap(); await audit('02-muc-tieu'); await btn(/^Tăng cơ|Tăng cơ/).first().tap()
  for (let i = 0; i < 3; i++) await btn('Tiếp tục').tap()
  await audit('03-dung-cu'); await btn('Tiếp tục').tap(); await audit('04-de-xuat')
  ok(await p.getByText('(đề xuất)').count() === 1, 'có đúng một giáo án đề xuất')
  await btn('Dùng giáo án này').tap(); await btn('Bắt đầu buổi tập').waitFor(); await audit('05-hom-nay')
  ok((await idb('settings'))[0].onboarded, 'lưu hồ sơ')
})
let wid
const mainEntry = async () => { const w = (await idb('workouts')).find(x => x.status === 'active'); return w }
await step('2. Buổi tập', async () => {
  await btn('Bắt đầu buổi tập').tap(); await btn(/Xong hiệp/).waitFor(); await audit('06-tap-khoi-dong')
  let w = await mainEntry(); wid = w.id
  ok(w.entries[0].section === 'warmup' && w.entries.at(-1).section === 'cooldown', 'tự thêm khởi động và giãn cơ')
  while ((w = await mainEntry()).entries.some(e => e.section === 'warmup' && e.sets.some(s => !s.done))) { const n = w.entries.flatMap(e => e.sets).filter(s => s.done).length; await btn(/Xong hiệp/).tap(); await p.waitForFunction(k => document.querySelector('[aria-label^="Đã xong"]')?.getAttribute('aria-label').startsWith(`Đã xong ${k} `), n + 1) }
  await p.waitForTimeout(200); await audit('07-tap-bai-chinh')
  const e0 = (await mainEntry()).entries.find(e => e.section === 'main')
  await btn(/Xong hiệp/).tap(); await p.getByRole('timer').waitFor()
  w = await mainEntry(); ok(w.entries.find(e => e.id === e0.id).sets.filter(s => s.done).length === 1, 'ghi một hiệp bằng 1 lần chạm')
  ok(w.restEndsAt > Date.now(), 'tự chạy giờ nghỉ'); await audit('08-nghi')
  const before = w.restEndsAt; await btn('+15 giây').tap(); await p.waitForTimeout(200); ok((await mainEntry()).restEndsAt === before + 15000, '+15 giây'); await btn('Bỏ qua').tap()
  const tang = btn(/^Tăng/).first(); await tang.tap(); await p.waitForTimeout(250); w = await mainEntry(); const cur = w.entries.find(e => e.id === e0.id)
  ok(JSON.stringify(cur.sets[1]) !== JSON.stringify(e0.sets[1]) && cur.sets[0].kg === e0.sets[0].kg, 'sửa kg/số lần không đổi hiệp đã xong')
  await p.getByLabel('RPE', { exact: true }).selectOption('8'); await p.waitForTimeout(200); ok((await mainEntry()).entries.find(e => e.id === e0.id).sets[1].rpe === 8, 'ghi RPE')
  await btn('Ghi chú').tap(); await p.getByLabel('Nấc ghế').fill('nấc 4'); await p.getByLabel('Cài đặt máy').fill('lỗ 7'); await audit('09-ghi-chu'); await btn('Lưu ghi chú').tap(); await p.getByText('nấc 4').waitFor(); ok(true, 'ghi chú ghế và máy hiện trong bài')
  await btn('Hướng dẫn', { exact: true }).tap(); await p.waitForTimeout(300); await audit('10-huong-dan')
  const shape = () => p.locator('dialog[open] svg[role=img]').first().innerHTML(); const a = await shape(); await p.waitForTimeout(500); ok(a !== await shape(), 'hình hướng dẫn chuyển động')
  await p.locator('dialog[open]').getByRole('button', { name: /^Dừng/ }).tap(); await p.waitForTimeout(150); const c = await shape(); await p.waitForTimeout(500); ok(c === await shape(), 'dừng được chuyển động'); await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  await p.reload(); await btn(/Xong hiệp/).waitFor(); ok((await mainEntry()).entries.find(e => e.id === e0.id).sets[0].done, 'tải lại trang giữa buổi không mất dữ liệu')
  const id0 = e0.exerciseId
  await btn('Thay bài').tap(); await p.waitForTimeout(300); await audit('11-thay-bai')
  const sug = p.locator('dialog[open] .divide-y button'); ok(await sug.count() === 4, '4 gợi ý thay bài', await sug.count()); await sug.first().tap(); await p.getByText('chỉ hôm nay.').first().waitFor()
  w = await mainEntry(); const ne = w.entries.find(e => e.replacedFrom === id0); ok(ne && w.entries.some(e => e.exerciseId === id0 && e.sets.every(s => s.done)), 'thay bài bằng 2 lần chạm, giữ hiệp đã xong')
  const prog0 = (await idb('programs')).find(x => x.id === w.programId), item = x => x.days.flatMap(d => d.items).find(i => i.id === ne.itemId).exerciseId
  ok(item(prog0) === id0, 'mặc định chỉ đổi hôm nay'); await btn('Đổi luôn trong giáo án').tap(); await p.waitForTimeout(300); ok(item((await idb('programs')).find(x => x.id === w.programId)) === ne.exerciseId, 'đổi luôn trong giáo án')
  await btn('Thêm bài vào buổi này').tap(); await p.locator('dialog[open]').getByLabel('Tìm bài tập').fill('hit dat'); await p.waitForTimeout(250); await p.locator('dialog[open] .divide-y button').first().tap(); await p.waitForTimeout(300)
  ok((await mainEntry()).entries.length === w.entries.length + 1, 'thêm bài giữa buổi')
  await btn('Khác', { exact: true }).tap(); await p.waitForTimeout(250); await audit('12-khac'); await p.keyboard.press('Escape'); await p.waitForTimeout(250)
  for (let i = 0; i < 90; i++) { if (await btn('Hoàn thành buổi tập').count()) break; const n = btn(/Xong hiệp|Sang bài còn dang dở/).first(); await n.tap(); await p.waitForTimeout(70) }
  await btn('Hoàn thành buổi tập').tap(); await p.waitForTimeout(250); await audit('13-ket-thuc'); await btn('Lưu buổi tập').tap(); await p.getByText('Đã lưu buổi tập').waitFor(); await audit('14-tong-ket')
  const d = (await idb('workouts')).find(x => x.id === wid); ok(d.status === 'done' && d.entries.every(e => e.sets.every(s => s.done)), 'buổi tập được lưu')
})
await step('3. Tiến độ', async () => {
  await p.getByRole('link', { name: 'Xem tiến độ' }).tap(); await p.getByText('Khối lượng mỗi tuần').waitFor(); await audit('15-tien-do')
  ok(await p.getByRole('button', { name: /buổi tập$/ }).count() === 1, 'lịch đánh dấu ngày tập')
  for (const [t, n] of [['Nhóm cơ', '16-nhom-co'], ['Kỷ lục', '17-ky-luc'], ['Cơ thể', '18-co-the']]) { await btn(t, { exact: true }).tap(); await p.waitForTimeout(250); await audit(n) }
  await btn('Ghi cân nặng, số đo').tap(); await p.getByRole('textbox', { name: 'Cân nặng' }).fill('70,5'); await btn('Lưu', { exact: true }).tap(); await p.waitForTimeout(300); ok((await idb('body'))[0]?.weight === 70.5, 'ghi cân nặng với dấu phẩy')
  await btn('Nhóm cơ', { exact: true }).tap(); await btn(/^Ngực.*%$/).tap(); await p.getByRole('slider').fill('90'); await btn('Lưu', { exact: true }).tap(); await p.waitForTimeout(250); ok(await btn(/Ngực \(đã sửa\)\s*90%/).count() === 1, 'sửa mức hồi phục')
})
await step('4. Thư viện', async () => {
  const count = async () => +(await p.locator('[aria-live=polite]').filter({ hasText: /^\d+ bài$/ }).innerText()).split(' ')[0]
  await go('/bai-tap'); await audit('19-thu-vien'); ok(await count() === 298, 'đủ 298 bài')
  const q = p.getByLabel('Tìm bài tập'); for (const t of ['day nguc', 'đẩy ngực', 'bench press']) { await q.fill(t); await p.waitForTimeout(200); ok(await count() > 0 && await count() < 298, `tìm "${t}": ${await count()} bài`) }
  await q.fill(''); await btn(/^Bộ lọc/).tap(); await p.waitForTimeout(300); await audit('19b-bo-loc'); await p.getByLabel('Nhóm bài').selectOption('chest'); await p.getByLabel('Dụng cụ').selectOption('dumbbell'); await p.getByLabel('Độ khó').selectOption('1'); await btn(/^Xem \d+ bài/).tap(); await p.waitForTimeout(300); ok(await count() > 0 && await count() < 25, `lọc kết hợp: ${await count()} bài`)
  await btn('Lưu yêu thích').first().tap(); await btn(/^Bộ lọc/).tap(); await btn('Bỏ lọc', { exact: true }).tap(); await btn(/^Xem \d+ bài/).tap(); await p.waitForTimeout(300); await btn('Yêu thích', { exact: true }).tap(); await p.waitForTimeout(200); ok(await count() === 1, 'yêu thích')
  await btn('Bỏ lọc Yêu thích').tap(); await btn('Bản đồ cơ').tap(); await p.waitForTimeout(200); await btn('Mông', { exact: true }).last().tap(); await p.waitForTimeout(200); await audit('20-ban-do-co'); ok(await p.getByRole('heading', { name: /^Mông: \d+ bài$/ }).count() === 1, 'bản đồ cơ ra danh sách')
  await btn('Dụng cụ', { exact: true }).tap(); await p.waitForTimeout(200); await audit('21-dung-cu'); await go('/dung-cu/lat_pulldown'); await go('/dung-cu/barbell'); await audit('22-trang-dung-cu')
  await go('/bai-tap/squat'); if (await p.getByText('Không tìm thấy').count()) await go('/bai-tap/back-squat'); await audit('23-bai-tap')
  await go('/bai-tap/tao'); await btn('Tạo bài tập').tap(); ok(await p.getByRole('alert').count() === 2, 'báo lỗi ngay ở tên và cơ chính'); await p.getByLabel('Tên bài', { exact: true }).fill('Bài của tôi'); await btn('Ngực giữa').first().tap(); await audit('24-tao-bai'); await btn('Tạo bài tập').tap(); await p.getByRole('heading', { name: 'Bài của tôi' }).waitFor(); ok((await idb('customExercises')).length === 1, 'tạo bài mới')
})
await step('5. Giáo án', async () => {
  await go('/giao-an'); await audit('25-giao-an'); await btn('Tạo mới').tap(); await p.getByLabel('Tên giáo án').fill('Giáo án thử')
  for (const t of ['squat', 'bench press', 'plank']) { await btn('Thêm bài tập').tap(); await p.locator('dialog[open]').getByLabel('Tìm bài tập').fill(t); await p.waitForTimeout(250); await p.locator('dialog[open] .divide-y button').first().tap(); await p.waitForTimeout(250) }
  const mine = async () => (await idb('programs')).find(x => x.name.startsWith('Giáo án thử')); let m = await mine(); ok(m?.days[0].items.length === 3, 'thêm 3 bài'); const ids = m.days[0].items.map(i => i.id)
  await btn('Ghép superset với bài dưới').first().tap(); await p.waitForTimeout(250); m = await mine(); ok(m.days[0].items[0].supersetId && m.days[0].items[0].supersetId === m.days[0].items[1].supersetId, 'superset'); await audit('26-sua-giao-an')
  const h = btn(/^Kéo để đổi thứ tự/), a = await h.nth(0).boundingBox(), z = await h.nth(2).boundingBox(); await p.mouse.move(a.x + 20, a.y + 20); await p.mouse.down(); await p.mouse.move(a.x + 20, a.y + 40, { steps: 4 }); await p.mouse.move(z.x + 20, z.y + 30, { steps: 10 }); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(400)
  m = await mine(); ok(m.days[0].items[2].id === ids[0], 'kéo thả đổi thứ tự'); ok(m.days[0].items.every(i => !i.supersetId), 'superset rời nhau tự tách')
  await btn('Nhân bản buổi').tap(); await p.waitForTimeout(250); m = await mine(); ok(m.days.length === 2 && m.days[1].items.length === 3, 'nhân bản buổi'); await p.getByRole('button', { name: 'Quay lại' }).tap(); await btn('Nhân bản').tap(); await p.waitForTimeout(300); ok((await idb('programs')).some(x => x.name === 'Giáo án thử (bản sao)'), 'nhân bản giáo án')
  await go('/giao-an/' + m.id); await audit('27-chi-tiet-giao-an')
})
await step('6. Công cụ', async () => {
  await go('/cong-cu'); await p.getByRole('textbox', { name: 'Tổng trọng lượng' }).fill('100'); await p.waitForTimeout(150); ok(await p.getByText(/Mỗi bên: (1 × 25 \+ 1 × 15|2 × 20)/).count() === 1, 'bánh tạ 100 kg', await p.getByText('Mỗi bên').innerText()); await audit('28-banh-ta')
  await btn('Khởi động', { exact: true }).tap(); await audit('29-khoi-dong'); await btn('kg/lb').tap(); await p.getByRole('textbox', { name: 'Kilogram' }).fill('100'); await p.waitForTimeout(100); ok((await p.getByRole('textbox', { name: 'Pound' }).inputValue()).startsWith('220'), '100 kg = 220,46 lb'); await btn('1RM').tap(); await audit('30-1rm')
})
await step('7. Sao lưu và khôi phục', async () => {
  const T = ['settings', 'favorites', 'customExercises', 'gyms', 'programs', 'workouts', 'notes', 'body', 'recovery'], snap = async () => { const o = {}; for (const t of T) o[t] = (await idb(t)).map(x => JSON.stringify(x, Object.keys(x).sort())).sort().length + JSON.stringify((await idb(t)).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)); return o }
  await go('/cai-dat'); await audit('31-cai-dat'); const before = await snap(); ok(T.every(t => before[t][0] !== '0'), 'mọi bảng đều có dữ liệu trước khi sao lưu', T.filter(t => before[t][0] === '0').join())
  let [d] = await Promise.all([p.waitForEvent('download'), btn('Xuất toàn bộ (JSON)').tap()]); const json = await d.path(); JSON.parse(readFileSync(json, 'utf8'))
  ;[d] = await Promise.all([p.waitForEvent('download'), btn('Xuất lịch sử tập (CSV)').tap()]); const csv = readFileSync(await d.path(), 'utf8'); ok(csv.split('\n').length > 10, `CSV có ${csv.trim().split('\n').length} dòng`)
  await btn('Xóa toàn bộ dữ liệu').tap(); await btn('Xóa tất cả').tap(); await btn('Bắt đầu').waitFor(); ok((await idb('workouts')).length === 0, 'xóa sạch')
  await btn('Bắt đầu').tap(); for (let i = 0; i < 4; i++) await btn('Tiếp tục').tap(); await btn('Dùng giáo án này').tap(); await go('/cai-dat')
  await p.getByLabel('Tệp JSON').setInputFiles({ name: 'hong.json', mimeType: 'application/json', buffer: Buffer.from('{"x":1}') }); await p.getByRole('alert').waitFor(); ok(true, 'từ chối tệp hỏng')
  await p.getByLabel('Tệp JSON').setInputFiles({ name: 'so-tap.json', mimeType: 'application/json', buffer: readFileSync(json) }); await btn('Khôi phục', { exact: true }).tap(); await p.getByText(/Đã khôi phục/).waitFor(); await p.waitForTimeout(300); const after = await snap(); const diff = T.filter(t => before[t] !== after[t]); ok(!diff.length, 'khôi phục giống hệt ở cả 9 bảng', diff.join())
})
await step('8. Nhập Strong, Hevy', async () => {
  const strong = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2026-11-02 18:00:00,"Push",1h,"Bench Press (Barbell)",1,60,8,0,0,"","",8\n2026-11-02 18:00:00,"Push",1h,"Bench Press (Barbell)",2,60,8,0,0,"","",\n2026-11-02 18:00:00,"Push",1h,"Bài lạ hoắc",1,10,12,0,0,"","",\n'
  const hevy = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n"Legs","4 Nov 2026, 18:00","4 Nov 2026, 19:00","","Squat (Barbell)",,"",0,"warmup",40,8,,,\n"Legs","4 Nov 2026, 18:00","4 Nov 2026, 19:00","","Squat (Barbell)",,"",1,"normal",80,5,,,8\n'
  const n = (await idb('workouts')).length
  for (const [name, t] of [['strong', strong], ['hevy', hevy]]) { await go('/nhap-csv'); await p.locator('input[type=file]').setInputFiles({ name: name + '.csv', mimeType: 'text/csv', buffer: Buffer.from(t) }); await btn(/^Nhập 1 buổi/).waitFor(); await audit('32-nhap-' + name); await btn(/^Nhập 1 buổi/).tap(); await p.getByText(/Đã nhập 1 buổi/).waitFor(); await p.waitForTimeout(300) }
  const ws = await idb('workouts'); ok(ws.length === n + 2, 'nhập 2 buổi'); ok(ws.some(w => w.source && w.entries.some(e => e.sets.some(s => s.type === 'warmup'))), 'giữ loại hiệp khởi động')
})
await step('9. Giao diện sáng, tối và đơn vị lb', async () => {
  await go('/cai-dat'); await btn('Tối', { exact: true }).tap(); await btn('lb', { exact: true }).tap(); await p.waitForTimeout(250); await audit('40-toi-cai-dat'); await go('/phong-gym/' + (await idb('gyms'))[0].id); await audit('41-phong-gym')
  for (const [h, n] of [['/', 'hom-nay'], ['/bai-tap', 'thu-vien'], ['/bai-tap/bench-press', 'bai-tap'], ['/giao-an', 'giao-an'], ['/tien-do', 'tien-do'], ['/tien-do?tab=muscle', 'nhom-co'], ['/cong-cu', 'cong-cu'], ['/gioi-thieu', 'gioi-thieu'], ['/buoi/' + wid, 'buoi']]) { await go(h); await audit('42-toi-' + n) }
  await go('/buoi/' + wid); await btn('Sửa buổi tập').tap(); await audit('43-sua-buoi'); await btn('Bỏ thay đổi').tap()
  await go('/'); await btn('Tạo và bắt đầu').tap(); await btn(/Xong hiệp/).waitFor(); await audit('44-toi-tap'); ok((await mainEntry()).entries.length > 0, 'tạo buổi nhanh')
})
await step('10. Offline', async () => {
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500); await ctx.setOffline(true); srv.kill(); await p.waitForTimeout(300)
  await p.reload(); await btn(/Xong hiệp/).waitFor(); const n = (await mainEntry()).entries.flatMap(e => e.sets).filter(s => s.done).length; await btn(/Xong hiệp/).tap(); await p.waitForTimeout(300); ok((await mainEntry()).entries.flatMap(e => e.sets).filter(s => s.done).length === n + 1, 'tắt máy chủ, tải lại vẫn mở và ghi được hiệp')
  await go('/giao-an'); ok(await p.evaluate(async () => { const i = [...document.images]; await Promise.all(i.map(x => x.decode().catch(() => {}))); return i.length >= 5 && i.every(x => x.naturalWidth > 0) }), 'ảnh bìa có khi offline')
})
ok(!errors.length, 'không có lỗi trong console', [...new Set(errors)].join(' | ').slice(0, 800))
await b.close(); srv.kill()
console.log(`\n${pass} đạt, ${fails.length} lỗi`); if (fails.length) { console.log(fails.map(f => ' - ' + f).join('\n')); process.exit(1) }
