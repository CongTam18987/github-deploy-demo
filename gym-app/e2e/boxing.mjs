// Kiểm phần boxing trên trình duyệt thật. Chạy: npm run build && node e2e/boxing.mjs
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4177, URL = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS
const srv = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break } catch { /* chờ máy chủ */ } await new Promise(r => setTimeout(r, 200)) }
const b = await chromium.launch(); let pass = 0; const fails = [], errors = []
const ok = (c, t, x = '') => { if (c) { pass++; console.log('  ✓', t) } else { fails.push(t); console.log('  ✗', t, x) } }
const open = async (gym = /Ở nhà, không dụng cụ/) => {
  const ctx = await b.newContext({ viewport: { width: 375, height: 760 }, hasTouch: true, isMobile: true, locale: 'vi-VN', serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(7000)
  p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
  p.btn = (n, x = {}) => p.getByRole('button', { name: n, ...x }); p.wait = (n = 350) => p.waitForTimeout(n); p.go = async h => { await p.goto(URL + '#' + h); await p.wait() }; p.body = () => p.locator('body').innerText()
  p.shot = async n => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n}: không tràn ngang`); if (SHOTS) await p.screenshot({ path: `${SHOTS}/bx-${n}.png` }) }
  p.all = s => p.evaluate(s => new Promise(r => { const q = indexedDB.open('so-tap'); q.onsuccess = () => { const d = q.result, x = d.transaction(s).objectStore(s).getAll(); x.onsuccess = () => { d.close(); r(x.result) } } }), s)
  await p.goto(URL); await p.btn('Bắt đầu').tap(); for (let i = 0; i < 3; i++) await p.btn('Tiếp tục').tap(); await p.btn(gym).first().tap(); await p.btn('Tiếp tục').tap(); await p.btn('Dùng giáo án này').tap(); await p.btn('Bắt đầu buổi tập').waitFor()
  return p
}
const step = async (t, f) => { console.log(`\n${t}`); try { await f() } catch (e) { fails.push(t); console.log('  ✗ DỪNG', String(e.message).split('\n').slice(0, 4).join('\n')); if (SHOTS) for (const c of b.contexts()) for (const q of c.pages()) await q.screenshot({ path: `${SHOTS}/bx-loi-${fails.length}.png` }).catch(() => {}) } }

const learn = step('Kỹ thuật, thuận tay, combo', async () => {
  const p = await open(); await p.getByRole('link', { name: /Kỹ thuật, combo và đồng hồ hiệp/ }).tap(); await p.wait()
  ok(await p.locator('main a[href^="#/bai-tap/boxing-"]').count() === 42, 'đủ 42 kỹ thuật'); ok(await p.locator('main a[href^="#/giao-an/"]').count() === 3, 'có 3 giáo án'); await p.shot('ky-thuat')
  await p.btn('Phòng thủ').tap(); await p.wait(); ok(await p.locator('main a[href^="#/bai-tap/boxing-"]').count() === 9, 'lọc nhóm phòng thủ')
  await p.go('/bai-tap/boxing-jab'); ok((await p.body()).includes('chân phải, tay trái'), 'thuận phải: jab bằng tay trái'); ok(!(await p.locator('svg g[transform*="scale(-1"]').count()), 'hình không lật'); await p.shot('jab')
  await p.go('/boxing'); await p.btn('Thuận trái').tap(); await p.wait(); ok((await p.body()).includes('Chân phải và tay phải ở trước'), 'đổi lời giải thích thế đứng'); await p.go('/bai-tap/boxing-jab'); ok((await p.body()).includes('chân trái, tay phải'), 'thuận trái: jab bằng tay phải'); ok(await p.locator('svg g[transform*="scale(-1"]').count() > 0, 'hình lật gương'); await p.reload(); await p.wait(600); ok((await p.body()).includes('chân trái, tay phải'), 'tải lại vẫn nhớ thuận tay')
  await p.go('/boxing?tab=combo'); ok(await p.locator('main a[href^="#/boxing/combo/"]').count() === 20, 'đủ 20 combo'); await p.shot('combo'); await p.go('/boxing/combo/1-2-ro-3'); ok((await p.body()).includes('Lặn né hook'), 'combo có tên từng động tác')
  const seen = new Set(); for (let i = 0; i < 50; i++) { seen.add(await p.locator('.min-h-14.bg-accent.num').allInnerTexts().then(x => x.join())); await p.waitForTimeout(90) } ok(['1', '2', 'Lặn', '3'].every(x => seen.has(x)), 'tô sáng lần lượt từng đòn', [...seen].join('|')); await p.shot('combo-chi-tiet')
  await p.context().close()
})
const timer = step('Đồng hồ hiệp, lưu lịch sử', async () => {
  const p = await open(); await p.clock.install(); await p.go('/boxing?tab=dong-ho'); ok(/3 hiệp 3 phút, nghỉ 1 phút/.test(await p.body()), 'mặc định 3 phút đấm, 1 phút nghỉ'); await p.shot('cai-dat'); await p.btn('Hiện và đọc').tap(); await p.wait(); ok((await p.body()).includes('chưa có giọng đọc tiếng Việt'), 'báo khi máy không có giọng Việt')
  const act = async () => (await p.all('workouts')).find(w => w.status === 'active'), done = async () => (await act()).entries.flatMap(e => e.sets.filter(s => s.done).map(s => s.sec))
  const run = async n => { await p.clock.runFor(n * 1000); await p.wait(250) }
  await p.btn('Bắt đầu', { exact: true }).tap(); await p.btn('Tạm dừng').waitFor(); ok((await p.body()).includes('Chuẩn bị, hiệp 1/3'), 'bấm một lần là chạy'); await run(13); let t = await p.body(); ok(t.includes('Đấm, hiệp 1/3'), 'vào hiệp 1'); ok(await p.locator('.min-h-14.num').count() >= 2, 'combo hiện trong hiệp'); await p.shot('dang-dam')
  await p.btn('Tạm dừng').tap(); const a = await p.getByRole('timer').innerText(); await run(30); ok(await p.getByRole('timer').innerText() === a, 'tạm dừng thì đứng yên'); await p.btn('Tiếp tục').tap(); await run(170); await p.shot('sap-het'); await run(12); ok((await p.body()).includes('Nghỉ, sắp tới hiệp 2/3'), 'hết hiệp sang nghỉ'); ok((await done()).join() === '180', 'ghi hiệp 1 đủ 180 giây', (await done()).join()); await p.shot('nghi')
  await p.btn('Bỏ qua nghỉ').tap(); await p.wait(); await run(75); await p.btn('Kết thúc hiệp').tap(); await p.wait(); const d = await done(); ok(d.length === 2 && d[1] >= 74 && d[1] <= 78, 'kết thúc sớm ghi đúng số giây thật', d.join())
  await p.reload(); await p.wait(700); ok((await p.body()).includes('hiệp 3/3') && (await done()).length === 2, 'tải lại giữa chừng: còn 2 hiệp đã xong, mở lại ở hiệp 3'); ok(await p.btn('Bắt đầu', { exact: true }).count() === 1, 'tải lại thì chờ bấm Bắt đầu')
  await p.btn('Bắt đầu', { exact: true }).tap(); await run(12); await p.btn('Kết thúc hiệp').tap(); await p.wait(); ok((await done()).length === 2 && (await p.body()).includes('không được ghi'), 'hiệp vài giây không được ghi'); ok((await p.body()).includes('2/3'), 'màn hình kết thúc báo 2/3'); await p.shot('xong')
  await p.btn('Kết thúc và lưu buổi').tap(); await p.wait(600); t = await p.body(); ok(/Hiệp boxing\s*2/.test(t) && !t.includes('Khối lượng (kg)'), 'buổi boxing hiện hiệp và phút, không hiện khối lượng tạ', t.slice(0, 200)); await p.shot('luu')
  await p.go('/tien-do'); t = await p.body(); ok(/2 hiệp boxing, 4,\d phút/.test(t), 'Tiến độ có số hiệp và số phút', t.slice(0, 300)); await p.shot('tien-do'); await p.go('/tien-do?tab=pr'); ok((await p.body()).includes('Chưa có kỷ lục'), 'không tạo kỷ lục giả')
  await p.context().close()
})
const prog = step('Giáo án boxing trong buổi tập', async () => {
  const p = await open(); await p.go('/giao-an/boxing-beginner-8w'); await p.btn('Theo giáo án này').tap(); await p.wait(); await p.go('/'); ok((await p.body()).includes('Thay cho Bao cát: đòn thẳng'), 'không có bao cát thì thay bài'); await p.shot('hom-nay')
  await p.btn('Bắt đầu buổi tập').tap(); await p.btn('Kết thúc').waitFor(); for (let i = 0; i < 12 && !(await p.btn('Mở đồng hồ hiệp').count()); i++) { await p.btn('Bài sau').tap(); await p.wait(150) }
  ok(await p.btn('Mở đồng hồ hiệp').count() === 1, 'bài boxing có nút mở đồng hồ'); await p.shot('buoi-tap'); await p.btn('Mở đồng hồ hiệp').tap(); await p.btn('Vào hiệp ngay').tap(); await p.wait(); ok(/Đấm, hiệp 1\//.test(await p.body()), 'đồng hồ lấy hiệp từ giáo án')
  await p.btn('Về buổi tập').tap(); await p.wait(); ok((await p.body()).includes('Rời đồng hồ?'), 'hỏi trước khi rời lúc đang đấm'); await p.btn('Rời đi').tap(); await p.btn('Kết thúc').waitFor(); ok(true, 'quay về buổi tập')
  await p.go('/boxing?tab=dong-ho&bai=boxing-jab'); ok((await p.body()).includes('sẽ được thêm vào buổi đó'), 'đang có buổi thì thêm vào buổi đó'); await p.btn('Bắt đầu', { exact: true }).tap(); await p.wait(500); const ws = await p.all('workouts'); ok(ws.length === 1 && ws[0].entries.at(-1).exerciseId === 'boxing-jab', 'chỉ có một buổi đang mở')
  await p.context().close()
})
await Promise.all([learn, timer, prog])
ok(!errors.length, 'không có lỗi trong console', errors.slice(0, 3).join('\n'))
await b.close(); srv.kill(); console.log(`\n${pass} đạt, ${fails.length} lỗi`); if (fails.length) { console.log(fails.join('\n')); process.exit(1) }
