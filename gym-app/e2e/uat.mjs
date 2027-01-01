// Kiểm thử lại từng mục trong báo cáo UAT ngày 01/01/2027. Chạy: npm run build && node e2e/uat.mjs
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4175, URL = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS
const srv = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break } catch { /* chờ máy chủ */ } await new Promise(r => setTimeout(r, 200)) }
const b = await chromium.launch(); let pass = 0; const fails = [], errors = []
const ok = (c, t, x = '') => { if (c) { pass++; console.log('  ✓', t) } else { fails.push(t); console.log('  ✗', t, x) } }
const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, locale: 'vi-VN' }), p = await ctx.newPage(); p.setDefaultTimeout(6000)
p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
const btn = (n, o = {}) => p.getByRole('button', { name: n, ...o }), wait = (n = 300) => p.waitForTimeout(n), go = async h => { await p.goto(URL + '#' + h); await wait() }
const shot = n => SHOTS && p.screenshot({ path: `${SHOTS}/uat-${n}.png` }), body = () => p.locator('main').innerText(), names = () => p.locator('main a[href^="#/bai-tap/"]:not([href$="/tao"])').evaluateAll(l => l.map(x => x.getAttribute('href').split('/').pop()))
const step = async (t, f) => { console.log(`\n${t}`); try { await f() } catch (e) { fails.push(t); console.log('  ✗ DỪNG', String(e.message).split('\n').slice(0, 4).join('\n')); await shot('loi-' + fails.length) } }

await step('1, 2, 3, 10, 11. Chọn mục tiêu và dụng cụ', async () => {
  await p.goto(URL); await btn('Bắt đầu').waitFor(); ok((await p.locator('body').innerText()).includes('43 loại dụng cụ'), '10: trang chào ghi 43 loại dụng cụ')
  ok(await p.locator('img[src*=welcome]').first().evaluate(e => e.style.background.includes('data:image')), '11: ảnh chào có bản mờ chờ tải')
  await btn('Bắt đầu').tap(); await btn(/Giảm mỡ/).first().tap(); for (let i = 0; i < 3; i++) await btn('Tiếp tục').tap()
  await btn(/Ở nhà, không dụng cụ/).tap(); await p.getByText(/Chỉnh từng dụng cụ/).tap(); await wait(); await p.locator('details').getByRole('button', { name: 'Tạ đơn', exact: true }).tap(); await wait()
  ok(await p.getByText('Tùy chỉnh', { exact: true }).count() === 1 && await p.locator('main button[aria-pressed=true], main [aria-checked=true]').filter({ hasText: 'không dụng cụ' }).count() === 0, '3: sửa dụng cụ thì bỏ chọn mẫu, hiện Tùy chỉnh'); ok(/đã chọn \d+\/43/.test(await p.locator('body').innerText()), '10: đếm đã chọn x/43'); await shot('tuy-chinh')
  await btn(/Ở nhà có tạ đơn/).tap(); await wait(); ok(await p.getByText('Tùy chỉnh', { exact: true }).count() === 0, '3: chọn lại mẫu thì hết Tùy chỉnh')
  await btn('Tiếp tục').tap(); await wait(); ok(/Tạ đơn 3 buổi[\s\S]{0,20}\(đề xuất\)/.test(await p.locator('body').innerText()), '1: đề xuất giáo án tạ đơn'); await shot('de-xuat')
  await btn('Dùng giáo án này').tap(); await btn('Bắt đầu buổi tập').waitFor(); const t = await body()
  ok(!t.includes('Thay cho') && !t.includes('Thiếu dụng cụ') && await p.locator('main .line-through').count() === 0, '1: Hôm nay không có bài bị gạch hay phải thay'); ok(t.includes('3 × 10–15') && !/\b6–10\b/.test(t), '2: số lần theo mục tiêu giảm mỡ', t.slice(0, 400)); await shot('hom-nay')
})
await step('2. Trang bài tập khớp giáo án', async () => { await go('/bai-tap/goblet-squat'); const t = await body(); ok(t.includes('Trong giáo án của bạn') && /3 × 10–15/.test(t) && t.includes('Gợi ý chung khi giảm mỡ'), '2: số của giáo án và gợi ý chung cùng mức'); await shot('goblet') })
await step('1. Giáo án máy vẫn dùng được', async () => { await go('/giao-an'); ok(/Tập được \d+\/\d+ bài/.test(await body()), '1: giáo án khác ghi rõ tập được bao nhiêu bài'); await shot('giao-an') })
await step('4, 8, 16, 18. Bộ lọc chung', async () => {
  await go('/bai-tap'); const y = (await p.locator('main a[href^="#/bai-tap/"]:not([href$="/tao"])').first().boundingBox()).y; ok(y < 360, '8: bài đầu tiên nằm trong nửa trên màn hình', y); await shot('danh-sach')
  await btn(/^Bộ lọc/).tap(); await wait(); await p.getByLabel('Nhóm bài').selectOption('shoulders'); await shot('bo-loc'); await btn(/^Xem \d+ bài/).tap(); await wait(); ok(await btn('Bỏ lọc Vai').count() === 1, '8: bộ lọc đang bật hiện thành nhãn bấm bỏ được')
  await btn('Bản đồ cơ').tap(); await wait(); ok(await btn('Bỏ lọc Vai').count() === 1, '4: bản đồ cơ cho thấy bộ lọc Vai'); await btn('Ngực giữa', { exact: true }).last().tap(); await wait()
  ok(p.url().includes('cochinh=chest_mid') && !/[?&]co=/.test(p.url()), '4: dùng một tham số cơ'); await shot('ban-do')
  ok(await p.locator('.scrollx').last().evaluate(e => getComputedStyle(e).maskImage !== 'none'), '16: hàng cơ mờ dần ở mép phải')
  await btn('Danh sách').tap(); await wait(); ok(await btn('Bỏ lọc Ngực giữa').count() === 1, '4: danh sách nhận cơ vừa chạm'); await btn(/^Bộ lọc/).tap(); await wait(); ok(await p.getByLabel('Cơ chính').inputValue() === 'chest_mid', '4: ô Cơ chính đồng bộ'); await p.keyboard.press('Escape'); await wait()
  await go('/bai-tap?q=zzzzqq'); ok(await p.getByRole('main').getByRole('button', { name: 'Bỏ lọc', exact: true }).count() === 1 && await p.locator('main a[href$="/tao"]').count() === 2, '18: trang trống có nút Bỏ lọc và Tạo bài'); await shot('trong'); await btn('Bỏ lọc', { exact: true }).tap(); await wait(); ok((await names()).length > 5, '18: Bỏ lọc trả lại danh sách')
})
await step('6. Tìm kiếm', async () => { for (const [q, id] of [['squat', 'back-squat'], ['deadlift', 'deadlift'], ['bench press', 'bench-press'], ['hít đất', 'push-up'], ['hit xa', 'pull-up'], ['goblet', 'goblet-squat'], ['front squat', 'front-squat']]) { await go('/bai-tap?q=' + encodeURIComponent(q)); const n = await names(); ok(n[0] === id, `6: "${q}" ra ${id} đầu tiên`, n.slice(0, 3)) } })
await step('5, 13. Bài liên quan và nhãn', async () => {
  for (const id of ['dumbbell-fly', 'lateral-raise', 'goblet-squat', 'back-squat']) { await go('/bai-tap/' + id); const n = await names(); ok(new Set(n).size === n.length && n.length > 0, `5: ${id} không lặp bài liên quan`, n); const t = await body(); ok(t.includes('Ghi: kg'), `13: ${id} nhãn cách ghi rõ`); if (['dumbbell-fly', 'lateral-raise'].includes(id)) ok(!/Kiểu: /.test(t), `13: ${id} không gắn nhãn Đẩy`) }
  await go('/bai-tap/dumbbell-fly'); const t = await body(); ok(t.includes('Bài thay thế') && t.indexOf('Bài thay thế') < t.indexOf('Cần dụng cụ phòng này chưa có'), '5: bài tập được đứng trước'); await p.evaluate(() => [...document.querySelectorAll('h3')].at(-1).scrollIntoView({ block: 'center' })); await shot('lien-quan')
})
await step('12. Nút quay lại', async () => { const q = await ctx.newPage(); for (const [h, to] of [['/bai-tap/dumbbell-fly', /#\/bai-tap$/], ['/dung-cu/barbell', /#\/bai-tap\?tab=equip$/]]) { await q.goto('about:blank'); await q.goto(URL + '#' + h); await q.getByRole('button', { name: 'Quay lại' }).tap(); await q.waitForTimeout(300); ok(to.test(q.url()), `12: mở thẳng ${h} rồi quay lại`, q.url()) } await q.close() })
await step('14. Hoàn tác yêu thích', async () => { await go('/bai-tap/dumbbell-fly'); await btn('Lưu yêu thích').tap(); await wait(); await btn('Bỏ yêu thích').tap(); await wait(); ok(await btn('Lưu yêu thích').count() === 1, '14: đã bỏ'); await btn('Hoàn tác').tap(); await wait(); ok(await btn('Bỏ yêu thích').count() === 1, '14: hoàn tác trả lại') })
await step('9, 15. Tạo bài', async () => {
  await go('/bai-tap/tao'); await btn('Tạo bài tập').tap(); await wait(); ok(await p.getByLabel('Tên bài').evaluate(e => e === document.activeElement && e.getAttribute('aria-invalid') === 'true'), '9: con trỏ nhảy về ô sai đầu tiên'); ok(await p.getByRole('alert').count() === 2, '9: lỗi nằm dưới từng ô'); await shot('loi-form')
  await p.getByLabel('Tên bài').fill('Bài UAT'); await btn('Ngực giữa', { exact: true }).first().tap(); await wait(100); ok(await btn('Ngực giữa', { exact: true }).count() === 1, '15: cơ chính không chọn lại được làm cơ phụ')
  ok(await p.getByLabel('Số hiệp').getAttribute('inputmode') === 'numeric', '9: bàn phím số'); await p.getByLabel('Số hiệp').fill('abc'); await p.getByLabel('Đến').fill('2'); await btn('Tạo bài tập').tap(); await wait(); ok((await p.getByRole('alert').allInnerTexts()).join('|').match(/Số hiệp từ 1 đến 20.*bằng hoặc lớn hơn/), '9: nói rõ ô nào sai', await p.getByRole('alert').allInnerTexts()); await shot('loi-so')
  ok(await p.locator('main select').evaluateAll(l => l.every(e => e.selectedOptions[0].text !== 'Đa khớp (compound)')), '15: nhãn ngắn, không bị cắt')
  await p.getByLabel('Số hiệp').fill('4'); await p.getByLabel('Đến').fill('12'); await btn('Tạo bài tập').tap(); await p.getByRole('heading', { name: 'Bài UAT' }).waitFor(); await wait(); const t = await body()
  ok(t.includes('Mức bạn đã đặt') && !t.includes('Gợi ý chung'), '15: số hiệp ghi là mức bạn đã đặt'); ok(await p.locator('main svg[viewBox]').evaluateAll(l => l.filter(e => e.getBoundingClientRect().height > 150).length) === 2, '15: bản đồ cơ chỉ hiện một lần'); await shot('bai-tu-tao')
})
await step('17. Màn hình rộng, thanh cuộn thật', async () => {
  const B = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] }), q = await (await B.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); await q.goto(URL); await q.getByRole('button', { name: 'Bắt đầu' }).waitFor()
  ok(await q.evaluate(() => innerWidth === document.documentElement.clientWidth && document.elementFromPoint(innerWidth - 2, 400).closest('#root')), '17: màn chào phủ tới mép phải, không có dải xám'); if (SHOTS) await q.screenshot({ path: `${SHOTS}/uat-1440.png` })
  const at = h => q.evaluate(async h => { location.hash = h; await new Promise(r => setTimeout(r, 700)); const m = document.querySelector('main').getBoundingClientRect(), d = document.documentElement; return { mid: Math.round((m.left + m.right) / 2), bar: innerWidth - d.clientWidth } }, h)
  const a = await at('#/nhap-csv'), tall = await q.evaluate(async () => { document.body.style.minHeight = '3000px'; await new Promise(r => setTimeout(r, 200)); const m = document.querySelector('main').getBoundingClientRect(); return { mid: Math.round((m.left + m.right) / 2), bar: innerWidth - document.documentElement.clientWidth } })
  ok(a.bar === 0 && tall.bar > 0 && Math.abs(a.mid - tall.mid) <= 1, '17: có hay không có thanh cuộn thì nội dung đứng yên', JSON.stringify([a, tall])); await B.close()
})
ok(!errors.length, 'không có lỗi trong console', errors.slice(0, 3))
await b.close(); srv.kill(); console.log(`\n${pass} đạt, ${fails.length} lỗi`); fails.forEach(f => console.log(' -', f)); process.exit(fails.length ? 1 : 0)
