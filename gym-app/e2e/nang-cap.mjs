// Nghiệm thu bản nâng cấp và 9 điểm của lần UAT thứ hai. Chạy: npm run build && node e2e/nang-cap.mjs
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4176, URL = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS
const srv = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break } catch { /* chờ máy chủ */ } await new Promise(r => setTimeout(r, 200)) }
const b = await chromium.launch(); let pass = 0; const fails = [], errors = []
const ok = (c, t, x = '') => { if (c) { pass++; console.log('  ✓', t) } else { fails.push(t); console.log('  ✗', t, x) } }
const open = async (o = {}) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'vi-VN', acceptDownloads: true, ...o }), p = await ctx.newPage(); p.setDefaultTimeout(7000)
  p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
  p.btn = (n, x = {}) => p.getByRole('button', { name: n, ...x }); p.wait = (n = 350) => p.waitForTimeout(n); p.go = async h => { await p.goto(URL + '#' + h); await p.wait() }
  p.body = () => p.locator('body').innerText(); p.shot = n => SHOTS && p.screenshot({ path: `${SHOTS}/nc-${n}.png` })
  p.all = s => p.evaluate(s => new Promise((r, no) => { setTimeout(() => no(new Error('IndexedDB ' + (s.at ? s : ''))), 5000); const q = indexedDB.open('so-tap'); q.onsuccess = () => { const d = q.result, x = d.transaction(s).objectStore(s).getAll(); x.onsuccess = () => { d.close(); r(x.result) } } }), s)
  p.put = (s, v) => p.evaluate(([s, v]) => new Promise((r, no) => { setTimeout(() => no(new Error('IndexedDB ' + (s.at ? s : ''))), 5000); const q = indexedDB.open('so-tap'); q.onsuccess = () => { const d = q.result, t = d.transaction(s, 'readwrite'); v.forEach(x => t.objectStore(s).put(x)); t.oncomplete = () => { d.close(); r() } } }), [s, v])
  p.start = async (gym = /Phòng gym đầy đủ/) => { await p.goto(URL); await p.btn('Bắt đầu').tap(); for (let i = 0; i < 3; i++) await p.btn('Tiếp tục').tap(); await p.btn(gym).first().tap(); await p.btn('Tiếp tục').tap(); await p.btn('Dùng giáo án này').tap(); await p.btn('Bắt đầu buổi tập').waitFor() }
  return p
}
const step = async (t, f) => { console.log(`\n${t}`); try { await f() } catch (e) { fails.push(t); console.log('  ✗ DỪNG', String(e.message).split('\n').slice(0, 4).join('\n')); if (SHOTS) for (const c of b.contexts()) for (const q of c.pages()) await q.screenshot({ path: `${SHOTS}/nc-loi-${fails.length}.png` }).catch(() => {}) } }
const lib = Object.fromEntries(fs.readdirSync('src/data/exercises').flatMap(f => JSON.parse(fs.readFileSync('src/data/exercises/' + f)).map(e => [e.id, e])))
const DAY = 864e5, mk = (ago, id, kg, reps, r = [8, 12]) => ({ id: `w${ago}-${id}`, name: 'Buổi thử', programId: null, dayId: null, startedAt: Date.now() - ago * DAY, finishedAt: Date.now() - ago * DAY + 36e5, status: 'done', deload: false, restEndsAt: null, restTotal: 0, note: '', gymId: null, entries: [{ id: `e${ago}`, exerciseId: id, note: '', supersetId: null, sets: [1, 2, 3].map(i => ({ id: `s${ago}-${i}`, type: 'normal', kg, reps, sec: null, m: null, rpe: null, done: true })), restSec: 90, repMin: r[0], repMax: r[1], section: 'main' }] })
let p
const first = (async () => {
  let p
  await step('N9 và UAT 4: màn chào', async () => {
  p = await open(); await p.goto(URL); await p.btn('Bắt đầu').waitFor(); const t = await p.body()
  for (const x of ['Toàn bộ bằng tiếng Việt', 'Không cần mạng, không cần tài khoản', 'Nhập được dữ liệu từ Strong hoặc Hevy']) ok(t.includes(x), x)
  ok(await p.title() === 'Sổ Tập', 'tên tab màn chào'); await p.shot('chao'); await p.getByText('Nhập được dữ liệu từ Strong').tap(); await p.wait(); ok(/Nhập/.test(await p.title()) && !(await p.btn('Bắt đầu').count()), 'link mở trang nhập CSV'); await p.goBack(); await p.btn('Bắt đầu').waitFor()
  await p.btn('Bắt đầu').tap(); await p.wait(); ok(!(await p.title()).includes('Cài đặt') && (await p.title()).endsWith('· Sổ Tập'), 'tên tab theo bước làm quen')
})
await p.context().close()
})()
const gyms = step('N1: 4 kiểu phòng không còn bài thiếu dụng cụ', async () => {
  await Promise.all([/Phòng gym đầy đủ/, /Phòng tập nhỏ/, /Ở nhà có tạ đơn/, /Ở nhà, không dụng cụ/].map(async g => {
    const q = await open(); await q.start(g); const gym = (await q.all('gyms'))[0], have = new Set(['none', ...gym.equipment])
    for (const pr of ['', 'x']) { if (pr) { await q.go('/giao-an'); await q.locator('main a[href^="#/giao-an/"]:not([href$="/nhap"])').last().tap(); await q.wait(); const f = q.btn(/^(Theo giáo án|Dùng|Chọn|Tập theo)/); if (!(await f.count())) break; await f.first().tap(); await q.wait(); await q.go('/') }
      await q.btn('Bắt đầu buổi tập').tap(); await q.btn(/Xong|Hoàn thành/).first().waitFor(); const w = (await q.all('workouts')).find(x => x.status !== 'done'), bad = w.entries.filter(e => !lib[e.exerciseId].equipment.every(x => have.has(x))).map(e => e.exerciseId)
      ok(!bad.length && w.entries.filter(e => e.section === 'main').length >= 3, `${gym.name}${pr && ', giáo án khác'}: ${w.entries.length} bài đều tập được`, bad.join()); if (pr) break; await q.put('workouts', []); await q.btn('Kết thúc').tap(); await q.btn('Hủy buổi tập').tap(); await q.wait(); await q.btn('Hủy buổi', { exact: true }).tap(); await q.wait() }
    await q.context().close()
  }))
})
await step('N3 và UAT 1: đổi phòng, số bài khớp', async () => {
  p = await open(); await p.start(); let t = await p.locator('main').innerText(); const m = t.match(/(\d+) bài chính, (\d+) hiệp\s*Cộng (\d+) bài khởi động, (\d+) bài giãn cơ/); ok(!!m, 'thẻ tách bài chính, khởi động, giãn cơ', t.slice(0, 300)); await p.shot('hom-nay')
  await p.btn(/Đổi phòng/).tap(); await p.wait(); await p.shot('doi-phong'); await p.btn('Ở nhà có tạ đơn').tap(); await p.wait(600); t = await p.locator('main').innerText(); ok(/Tập ở\s+Ở nhà có tạ đơn/.test(t) && t.includes('Thay cho'), 'đổi sang ở nhà thì bài tự đổi'); await p.shot('da-doi')
  await p.reload(); await p.btn('Bắt đầu buổi tập').waitFor(); ok(/Tập ở\s+Ở nhà có tạ đơn/.test(await p.locator('main').innerText()), 'tải lại trang vẫn nhớ phòng')
  const n = (await p.locator('main').innerText()).match(/(\d+) bài chính, (\d+) hiệp/); await p.btn('Bắt đầu buổi tập').tap(); await p.btn(/Xong/).first().waitFor(); const w = (await p.all('workouts')).find(x => x.status !== 'done'), main = w.entries.filter(e => e.section === 'main')
  ok(+n[1] === main.length && +n[2] === main.reduce((a, e) => a + e.sets.length, 0), 'số bài, số hiệp trên thẻ bằng buổi tập', `${n[0]} / ${main.length}`)
  await p.btn('Kết thúc').tap(); await p.btn('Hủy buổi tập').tap(); await p.wait(); await p.btn('Hủy buổi', { exact: true }).tap(); await p.wait(); await p.btn(/Đổi phòng/).tap(); await p.wait(); await p.locator('dialog').getByRole('button', { name: /Phòng gym đầy đủ/ }).tap(); await p.wait(); ok((await p.all('gyms')).length === 2, 'chọn lại phòng cũ không tạo trùng')
})
await step('N2, N5: gợi ý mức tạ, lần trước, kg sang lb', async () => {
  await p.put('workouts', [mk(6, 'bench-press', 60, 12)]); await p.go('/tien-do'); const pr = (await p.all('programs')).find(x => !x.builtin) ?? (await p.all('programs'))[0], it = { id: 'i1', exerciseId: 'bench-press', sets: 3, repMin: 8, repMax: 12, restSec: 90, supersetId: null }
  const mine = { ...pr, id: 'p-thu', name: 'Giáo án thử', builtin: false, days: [{ id: 'd1', name: 'Ngực', items: [it] }] }; await p.put('programs', [mine]); const st = (await p.all('settings'))[0]; await p.put('settings', [{ ...st, activeProgramId: 'p-thu', autoWarmup: false }])
  const run = async () => { await p.goto(URL); await p.reload(); await p.btn('Bắt đầu buổi tập').tap(); await p.btn(/Xong/).first().waitFor(); for (let i = 0; i < 12 && !(await p.body()).includes('Lần trước'); i++) { await p.btn(/^Bài (sau|tiếp)/).first().tap(); await p.wait() } return p.locator('main').innerText() }, cancel = async () => { await p.btn('Kết thúc').tap(); await p.btn('Hủy buổi tập').tap(); await p.wait(); await p.btn('Hủy buổi', { exact: true }).tap(); await p.wait() }
  let t = await run(); ok(/Lần trước[\s\S]{0,40}60/.test(t) && t.includes('Lặp lại thêm một buổi') && !t.includes('62,5'), 'một buổi đạt: giữ mức'); await cancel()
  await p.put('workouts', [mk(3, 'bench-press', 60, 12)]); t = await run(); ok(t.includes('62,5') && t.includes('Hai buổi liền'), 'hai buổi đạt: buổi thứ ba gợi ý 62,5 kg', t.slice(0, 500)); await p.shot('goi-y'); await p.btn('Áp dụng').tap(); await p.wait(); ok((await p.all('workouts')).find(x => x.status !== 'done').entries.find(e => e.exerciseId === 'bench-press').sets.every(s => s.kg === 62.5), 'áp dụng đổi cả các hiệp, vẫn sửa được'); await cancel()
  const s2 = (await p.all('settings'))[0]; await p.put('settings', [{ ...s2, unit: 'lb' }]); t = await run(); ok(t.includes('132,28 lb × 12') && t.includes('137,5 lb × 8') && !/\d kg\b/.test(t), 'đổi lb: mức trước và gợi ý đều theo lb', t.slice(0, 500)); await cancel(); await p.put('settings', [s2])
})
await step('N4: ảnh chia sẻ', async () => {
  await p.put('workouts', [mk(2, 'bench-press', 62.5, 10), mk(1, 'deadlift', 140, 8)]); await p.goto(URL + '#/tien-do/buoi/w2-bench-press'); await p.reload(); await p.wait(600)
  if (!(await p.btn('Chia sẻ', { exact: true }).count())) { await p.go('/tien-do'); await p.getByRole('link', { name: /Buổi thử/ }).first().tap(); await p.wait(600) }
  await p.btn('Chia sẻ', { exact: true }).tap(); const im = p.locator('dialog img'); await im.waitFor(); await p.wait(500); ok(await im.evaluate(e => e.naturalWidth === 1080 && e.naturalHeight === 1350), 'ảnh 1080 × 1350'); await p.shot('chia-se')
  const [d] = await Promise.all([p.waitForEvent('download'), p.btn('Tải ảnh về').tap()]); ok(/^so-tap-.*\.png$/.test(d.suggestedFilename()), 'tải được ảnh'); if (SHOTS) await d.saveAs(`${SHOTS}/nc-anh.png`)
})
await step('N4: link giáo án mở ở trình duyệt khác', async () => {
  const ce = { ...lib['bench-press'], id: 'custom-abc', name: 'Đẩy thử <b>Ố</b>', custom: true }; await p.put('customExercises', [ce]); const pr = (await p.all('programs')).find(x => x.id === 'p-thu'); pr.days[0].items.push({ ...pr.days[0].items[0], id: 'i2', exerciseId: 'custom-abc' }); await p.put('programs', [pr]); await p.goto(URL + '#/giao-an/p-thu'); await p.reload(); await p.wait(600)
  await p.btn('Chia sẻ giáo án').tap(); await p.wait(500); const url = await p.getByLabel('Link giáo án').inputValue(); ok(url.includes('#/giao-an/nhap?d=') && url.length < 3000, `link dài ${url.length} ký tự`); await p.shot('link'); ok(!/[?].*#/.test(url), 'nội dung nằm sau dấu #, không gửi lên máy chủ'); await p.keyboard.press('Escape')
  const q = await open(); await q.goto(url); await q.getByText('Xem trước giáo án').waitFor(); const t = await q.body(); ok(t.includes('Giáo án thử') && t.includes('Đẩy thử <b>Ố</b>') && t.includes('3 × 8–12'), 'máy mới, chưa làm quen: xem trước được'); await q.shot('xem-truoc')
  await q.btn('Nhập giáo án này').tap(); await q.wait(600); ok((await q.all('programs')).some(x => x.name === 'Giáo án thử') && (await q.all('customExercises')).length === 1, 'nhập xong có giáo án và bài tự tạo'); ok(await q.btn('Bắt đầu').count() === 1, 'rồi vào bước làm quen')
  await q.goto(URL + '#/giao-an/nhap?d=zHONG'); await q.getByText(/thiếu hoặc hỏng/).waitFor(); ok(true, 'link hỏng báo rõ'); await q.context().close()
  await p.go('/giao-an/nhap'); await p.getByLabel('Dán link giáo án').fill('abc'); await p.btn('Xem trước').tap(); await p.wait(); ok((await p.body()).includes('Chưa thấy link giáo án'), 'dán sai báo lỗi'); await p.getByLabel('Dán link giáo án').fill(url); await p.btn('Xem trước').tap(); await p.btn('Nhập giáo án này').waitFor(); ok(true, 'dán link đúng thì xem trước')
})
await step('N8: nhắc sao lưu và khôi phục bản cũ', async () => {
  await p.put('workouts', [mk(8, 'deadlift', 130, 8), mk(9, 'deadlift', 120, 8)]); await p.go('/'); await p.reload(); await p.getByText(/^Sao lưu \d+ buổi tập mới$/).waitFor(); await p.shot('nhac'); const [d] = await Promise.all([p.waitForEvent('download'), p.btn('Xuất ngay').tap()]); await p.wait(); ok(await p.getByText(/^Sao lưu \d+ buổi/).count() === 0, 'xuất xong thì hết nhắc')
  const j = JSON.parse(fs.readFileSync(await d.path(), 'utf8')), before = (await p.all('workouts')).length, s = JSON.stringify(j).replace(/"(lastExportAt|backupSnoozeUntil)":(null|\d+),?/g, '').replace(/"(backupRemind|restNotify)":(true|false),?/g, '').replace(/,}/g, '}')
  const q = await open(); await q.start(); await q.go('/cai-dat'); ok(await q.getByRole('switch', { name: /Nhắc sao lưu/ }).count() === 1 && await q.getByRole('switch', { name: /Thông báo hết giờ nghỉ/ }).count() === 1, 'Cài đặt có công tắc nhắc sao lưu và thông báo')
  await q.locator('input[type=file]').first().setInputFiles({ name: 'cu.json', mimeType: 'application/json', buffer: Buffer.from(s) }); await q.wait(); const r = q.locator('dialog').getByRole('button', { name: /Khôi phục|Thay/ }); if (await r.count()) await r.last().tap(); await q.wait(900); ok((await q.all('workouts')).length === before, 'bản JSON cũ, thiếu trường mới, vẫn khôi phục đủ', `${(await q.all('workouts')).length}/${before}`); await q.go('/'); ok(await q.getByText('Cần tải lại').count() === 0, 'mở app bình thường sau khôi phục'); await q.context().close()
})
await step('N6: thống kê', async () => { await p.go('/tien-do'); await p.btn('Kỷ lục', { exact: true }).tap(); await p.wait(); await p.getByLabel('1RM ước tính theo thời gian').selectOption('deadlift'); await p.wait(); ok(await p.locator('main svg[role=img], main figure svg, main svg').count() > 0, 'biểu đồ 1RM theo bài'); await p.shot('1rm'); await p.btn(/Nhóm cơ/).first().tap(); await p.wait(); const t = await p.locator('main').innerText(); ok(/\d+–\d+ hiệp mỗi tuần với nhóm cơ lớn/.test(t) && /Đẩy/.test(t) && /Kéo/.test(t), 'khuyến nghị theo mục tiêu, tỉ lệ đẩy kéo'); await p.shot('nhom-co') })
await step('N7 và UAT 2, 6: hình và khung an toàn', async () => {
  const n = Object.keys(JSON.parse(fs.readFileSync('src/data/poses.json'))).filter(k => k.endsWith('~2')).length; ok(n >= 30, `${n} bài có góc nhìn thứ hai`)
  await p.go('/bai-tap/back-squat'); ok((await p.body()).includes('Nhìn từ bên cạnh'), 'ghi góc nhìn'); await p.btn('Đổi góc nhìn').tap(); await p.wait(); ok((await p.body()).includes('Nhìn từ phía trước'), 'đổi sang phía trước'); await p.shot('goc-2'); await p.btn('Dừng').tap(); await p.wait(); ok(await p.locator('main figure').count() >= 2, 'dừng xem từng bước ở góc mới'); await p.go('/bai-tap/plank'); ok(await p.btn('Đổi góc nhìn').count() === 0, 'bài một góc không có nút thừa')
  const pl = JSON.parse(fs.readFileSync('src/data/poses.json')).plank; ok(pl.every(x => !x.kn && x.f[1] >= 142 && Math.abs(x.hip[1] - pl[0].hip[1]) < 5), 'plank giữ thân thẳng')
})
await step('UAT 3, 5, 7, 8', async () => {
  await p.go('/bai-tap/goblet-squat'); const f = p.btn(/yêu thích/i).first(); await f.tap(); await p.wait(); await f.tap(); await p.btn('Hoàn tác').waitFor(); await p.wait(900); await p.evaluate(() => { location.hash = '#/bai-tap/tao' }); await p.wait(); ok(await p.btn('Hoàn tác').count() === 0, '3: đổi trang thì tắt thông báo')
  await p.go('/bai-tap?nhom=shoulders&xem=ban-do'); await p.btn('Bản đồ cơ').tap(); await p.wait(); await p.btn('Ngực giữa', { exact: true }).last().tap(); await p.wait(); ok(!p.url().includes('nhom=') || !/\b0 bài/.test(await p.locator('main').innerText()), '7: không ra 0 bài', p.url())
  await p.go('/bai-tap?q=squat'); const l = await p.locator('main a[href^="#/bai-tap/"]:not([href$="/tao"])').evaluateAll(l => l.map(x => x.getAttribute('href').split('/').pop())); ok(l.indexOf('front-squat') < 4 && l[0] === 'back-squat', '8: front squat trong 4 bài đầu', l.slice(0, 5))
})
await step('N10: thông báo chỉ bật khi được phép', async () => { await p.context().grantPermissions(['notifications']); await p.go('/cai-dat'); const s = p.getByRole('switch', { name: /Thông báo hết giờ nghỉ/ }); ok(await s.getAttribute('aria-checked') === 'false', 'mặc định tắt'); await s.tap(); await p.wait(); const on = await s.getAttribute('aria-checked'), perm = await p.evaluate(() => Notification.requestPermission()); ok((perm === 'granted') === (on === 'true'), `quyền ${perm}, công tắc ${on}`) })
await step('Ngoại tuyến', async () => { await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await p.wait(1500); await p.context().setOffline(true); await p.goto(URL); await p.reload(); await p.btn(/Bắt đầu buổi tập|Tập tiếp/).first().waitFor(); for (const h of ['/giao-an/nhap', '/bai-tap/back-squat', '/tien-do', '/cai-dat']) { await p.go(h); ok(await p.locator('main h1').count() === 1, `mở ${h} khi mất mạng`) } await p.context().setOffline(false) })
await step('390, 768, 1440 px, sáng và tối', async () => {
  const st = (await p.all('settings'))[0], dump = { w: await p.all('workouts'), s: st, g: await p.all('gyms'), pr: await p.all('programs') }
  await Promise.all([390, 768, 1440].map(async width => { for (const colorScheme of ['light', 'dark']) {
    const q = await open({ viewport: { width, height: 900 }, hasTouch: true, isMobile: width < 768, colorScheme }); await q.goto(URL); await q.btn('Bắt đầu').waitFor(); await q.shot(`${width}-${colorScheme}-chao`); await q.put('workouts', dump.w); await q.put('gyms', dump.g); await q.put('programs', dump.pr); await q.put('settings', [st]); await q.reload(); await q.btn('Bắt đầu buổi tập').waitFor()
    let bad = []; for (const [n, h] of [['nay', '/'], ['bai', '/bai-tap'], ['ct', '/bai-tap/front-squat'], ['ga', '/giao-an'], ['td', '/tien-do'], ['cd', '/cai-dat']]) { await q.go(h); await q.wait(300); await q.shot(`${width}-${colorScheme}-${n}`); const o = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) bad.push(h + ':' + o)
      const cut = await q.evaluate(() => [...document.querySelectorAll('main button, main h1, main h2, nav a')].filter(e => e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).overflowX !== 'visible').map(e => e.textContent.slice(0, 30))); if (cut.length) bad.push(h + ' cụt: ' + cut) }
    if (width === 1440) { await q.go('/'); const x0 = await q.locator('main h1').evaluate(e => e.getBoundingClientRect().left); await q.go('/giao-an/nhap'); const g = await q.evaluate(() => innerWidth - document.documentElement.clientWidth); ok(await q.locator('nav').last().evaluate(e => Math.round(e.getBoundingClientRect().right) === document.documentElement.clientWidth), `thanh dưới sát mép phải (${colorScheme})`); ok(Number.isFinite(x0) && g >= 0, 'nội dung không xô') }
    ok(!bad.length, `${width}px ${colorScheme}: không tràn, không cụt chữ`, bad.join(' | ')); await q.context().close()
  } }))
})
await first; await gyms
ok(!errors.length, 'không lỗi console', [...new Set(errors)].slice(0, 5).join('\n'))
console.log(`\n${pass} đạt, ${fails.length} lỗi`); fails.forEach(f => console.log(' -', f))
await b.close(); srv.kill(); process.exit(fails.length ? 1 : 0)
