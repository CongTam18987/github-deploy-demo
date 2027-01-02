import { existsSync, readdirSync } from 'node:fs'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// Liệt kê các mp3 đang có lúc build, để app biết câu nào đã thu âm mà không phải dò file.
function audioList(): Plugin {
  const id = 'virtual:audio-files'
  const scan = () => ['vi', 'en', 'sfx'].flatMap((dir) => {
    const path = new URL(`./public/audio/${dir}`, import.meta.url)
    return existsSync(path)
      ? readdirSync(path).filter((f) => f.endsWith('.mp3')).map((f) => `${dir}/${f.slice(0, -4)}`)
      : []
  })
  return {
    name: 'audio-list',
    resolveId: (x) => (x === id ? '\0' + id : undefined),
    load: (x) => (x === '\0' + id ? `export default ${JSON.stringify(scan())}` : undefined),
  }
}

export default defineConfig({
  base: './',
  plugins: [
    audioList(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script', // không tự tải lại trang giữa lúc bé đang chơi
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,mp3}'], maximumFileSizeToCacheInBytes: 5_000_000 },
      manifest: {
        name: 'Bé Ham Học', short_name: 'Bé Ham Học', lang: 'vi',
        start_url: './', scope: './', display: 'standalone', orientation: 'any',
        background_color: '#FFF3D1', theme_color: '#FFF3D1',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
})
