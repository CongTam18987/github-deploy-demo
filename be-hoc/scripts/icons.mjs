// Vẽ icon tạm từ khuôn mặt Nghé. Icon chính thức làm ở giai đoạn 4.
import { createRequire } from 'node:module'
import { createServer } from 'vite'
const { chromium } = createRequire(import.meta.url)('playwright')

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true }, logLevel: 'error' })
const { mascot } = await server.ssrLoadModule('/src/mascot/mascot.ts')
await server.close()
const browser = await chromium.launch()
for (const [file, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<body style="margin:0;background:#FFC93C">${mascot('wave').replace('0 0 200 250', '-14 -24 228 228')}`)
  await page.evaluate(() => document.querySelectorAll('.m-wave-arm, .mascot > g:not(.m-head)').forEach((e) => e.remove()))
  await page.screenshot({ path: `public/${file}.png` })
}
await browser.close()
