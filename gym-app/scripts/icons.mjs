// Xuất icon PNG từ public/icon.svg. Cần Playwright và Chromium trên máy.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const svg = readFileSync('public/icon.svg', 'utf8'), b = await chromium.launch(), p = await b.newPage()
// maskable và apple-touch: nền phủ kín, hình nằm trong vùng an toàn 80%
for (const [name, size, full] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable', 512, 1], ['apple-touch-icon', 180, 1]]) {
  await p.setViewportSize({ width: size, height: size })
  const inner = svg.replace('<svg ', `<svg width="${full ? size * 0.8 : size}" height="${full ? size * 0.8 : size}" `)
  await p.setContent(`<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;${full ? 'background:#14181F' : ''}">${inner}</body>`)
  await p.screenshot({ path: `public/${name}.png`, omitBackground: true })
}
await b.close()
