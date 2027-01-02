// Chơi thật bằng cảm ứng trên bản build. Chạy `npm run build` trước.
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { preview } from 'vite'
const { chromium } = createRequire(import.meta.url)('playwright')

mkdirSync('.shots', { recursive: true })
const server = await preview({ preview: { port: 4181 }, logLevel: 'error' })
const URL_ = 'http://localhost:4181/'
const browser = await chromium.launch()
const fails = []
const check = (ok, name) => { console.log(`${ok ? '  ok ' : 'LỖI  '} ${name}`); if (!ok) fails.push(name) }

async function open(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  page.setDefaultTimeout(6000)
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()) })
  await page.addInitScript(() => {
    window.said = []
    window.tones = 0
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [{ lang: 'vi-VN', name: 'giả' }], cancel() {},
      speak(u) { window.said.push(u.text); setTimeout(() => u.onend?.(), 60) },
    } })
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t } }
    const real = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () { window.tones++; return real.call(this) }
  })
  await page.goto(URL_)
  const cdp = await ctx.newCDPSession(page)
  page.touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  return { ctx, page }
}

/** Các điểm trên màn hình của nét i. */
const strokePoints = (page, i) => page.evaluate((i) => {
  const path = document.querySelectorAll('.track-path')[i]
  const m = path.getScreenCTM()
  const len = path.getTotalLength()
  return Array.from({ length: 26 }, (_, k) => {
    const p = path.getPointAtLength((len * k) / 25).matrixTransform(m)
    return [p.x, p.y]
  })
}, i)

const wobble = (k) => Math.sin(k * 1.3) * 12 // tay bé không đi thẳng
async function draw(page, i, from = 0, to = 25) {
  const pts = await strokePoints(page, i)
  await page.touch('touchStart', ...pts[from])
  for (let k = from + 1; k <= to; k++) await page.touch('touchMove', pts[k][0] + (k < 25 ? wobble(k) : 0), pts[k][1])
  await page.touch('touchEnd')
}
const painted = (page, i) => page.evaluate((i) => {
  const p = document.querySelectorAll('.paint-path')[i]
  return p.style.visibility === 'visible' ? p.style.strokeDasharray : ''
}, i)
const starsOn = (page) => page.locator('.stars .on').count()
async function playLetter(page) {
  const n = await page.locator('.track-path').count()
  for (let round = await starsOn(page); round < 3; round++) {
    for (let i = 0; i < n; i++) await draw(page, i)
    await page.waitForFunction((r) => document.querySelectorAll('.stars .on').length > r, round, { timeout: 4000 })
    if (round < 2) await page.waitForFunction(() => !document.querySelector('.board.full'), null, { timeout: 5000 })
  }
  await page.waitForSelector('.next', { timeout: 4000 })
}
/** Nút đủ 64pt và mọi thứ nằm trong màn hình. */
async function layout(page, name) {
  const bad = await page.evaluate(() => [...document.querySelectorAll('button, .stars, .board')].flatMap((el) => {
    const r = el.getBoundingClientRect()
    const out = r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1
    const small = el.tagName === 'BUTTON' && Math.min(r.width, r.height) < 64
    return out || small ? [`${el.className} ${Math.round(r.width)}x${Math.round(r.height)} @${Math.round(r.left)},${Math.round(r.top)}`] : []
  }))
  const covered = await page.evaluate(() => {
    const m = document.querySelector('.mascot').getBoundingClientRect()
    return [...document.querySelectorAll('.card, .round, .next, .board')].filter((el) => {
      const r = el.getBoundingClientRect()
      return Math.min(r.right, m.right) - Math.max(r.left, m.left) > 2 && Math.min(r.bottom, m.bottom) - Math.max(r.top, m.top) > 2
    }).map((el) => `Nghé chạm ${el.className.baseVal ?? el.className}`)
  })
  bad.push(...covered)
  check(!bad.length, `bố cục ${name} ${bad.join(' | ')}`)
}

async function fullPlay() {
  const { ctx, page } = await open(390, 844)
  await page.waitForTimeout(300)
  check((await page.evaluate(() => window.said.length)) === 0, 'chưa chạm thì chưa phát tiếng')
  await page.tap('[data-game=count]')
  check((await page.evaluate(() => window.said.join())).includes('đang ngủ'), 'game chưa có: Nghé dẫn về game chơi được')
  await page.tap('[data-game=trace]')
  await page.tap('[data-letter=vi-a]')
  await page.waitForTimeout(700)
  check((await page.evaluate(() => window.said)).includes('a'), 'vào bài đọc âm "a"')
  check(await page.locator('.pointer.show').count() === 1, 'bàn tay tự tô mẫu')

  await draw(page, 0, 0, 12)
  const half = await painted(page, 0)
  await page.waitForTimeout(300)
  check(half !== '' && half !== 'none' && (await painted(page, 0)) === half, `nhấc tay giữ phần đã tô (${half})`)
  const pts = await strokePoints(page, 0)
  await page.touch('touchStart', ...pts[12])
  await page.touch('touchMove', pts[12][0] - 110, pts[12][1] - 60)
  check(await page.locator('.stage.shake').count() === 1, 'đi lạc thì rung nhẹ')
  await page.touch('touchEnd')
  check((await painted(page, 0)) !== '', 'đi lạc không mất phần đã tô')

  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(200)
  check((await painted(page, 0)) !== '', 'xoay màn hình giữ phần đã tô')
  await draw(page, 0, 11, 25)
  check((await painted(page, 0)) === 'none', 'xoay xong tô tiếp được')
  await page.setViewportSize({ width: 390, height: 844 })
  await draw(page, 1); await draw(page, 2)
  await page.waitForTimeout(150)
  check(await starsOn(page) === 1, 'xong lượt 1 được 1 sao')
  await page.screenshot({ path: '.shots/sao.png' })
  await page.waitForFunction(() => !document.querySelector('.board.full'))
  await playLetter(page)
  await page.waitForTimeout(900)
  const said = await page.evaluate(() => window.said)
  check(said.includes('áo'), 'xong bài đọc từ "áo"')
  check((await page.evaluate(() => window.tones)) > 0, 'có hiệu ứng âm thanh')
  await page.screenshot({ path: '.shots/thuong.png' })
  await layout(page, 'phần thưởng dọc')
  await page.setViewportSize({ width: 667, height: 375 }); await layout(page, 'phần thưởng ngang')
  await page.screenshot({ path: '.shots/thuong-ngang.png' })
  await page.setViewportSize({ width: 390, height: 844 })
  for (const word of ['bò', 'cá']) {
    await page.tap('.next', { force: true })
    await playLetter(page)
    await page.waitForTimeout(500)
    check((await page.evaluate(() => window.said)).includes(word), `hoàn thành chữ tiếp theo, đọc "${word}"`)
  }
  await page.tap('.next', { force: true })
  check(await page.locator('.badge').count() === 3, 'cả 3 chữ có sao ở màn chọn')
  await page.screenshot({ path: '.shots/chon-xong.png' })

  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForTimeout(800)
  await ctx.setOffline(true)
  await page.reload()
  await page.tap('[data-game=trace]')
  check(await page.locator('.badge').count() === 3, 'tắt mạng, mở lại vẫn chạy và còn tiến độ')
  check(!page.errors.length, `không lỗi JS ${page.errors.join(' | ')}`)
  await ctx.close()
}

const SIZES = [['iphone-se', 320, 568], ['iphone', 393, 852], ['iphone-ngang', 852, 393], ['se-ngang', 568, 320], ['ipad', 820, 1180], ['ipad-ngang', 1180, 820]]
async function size([name, w, h]) {
    const { ctx, page } = await open(w, h)
    await page.waitForTimeout(200)
    await layout(page, `trang chủ ${name}`)
    await page.screenshot({ path: `.shots/${name}-1.png` })
    await page.tap('[data-game=trace]')
    await layout(page, `chọn chữ ${name}`)
    await page.screenshot({ path: `.shots/${name}-2.png` })
    await page.tap('[data-letter=vi-b]')
    await draw(page, 0)
    await page.waitForTimeout(1300)
    await layout(page, `tô chữ ${name}`)
    await page.screenshot({ path: `.shots/${name}-3.png` })
    await ctx.close()
}

const results = await Promise.allSettled([fullPlay(), ...SIZES.map(size)])
for (const r of results) if (r.status === 'rejected') { console.error(String(r.reason).slice(0, 400)); fails.push('dừng giữa chừng') }
await browser.close()
await server.close()
console.log(fails.length ? `\n${fails.length} lỗi` : '\nTất cả đạt')
process.exit(fails.length ? 1 : 0)
