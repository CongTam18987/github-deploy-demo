import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// base './' để chạy được ở bất kỳ đường dẫn con nào (GitHub Pages, Netlify, máy chủ nội bộ...)
export default defineConfig({
  base: './',
  plugins: [
    react(), tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,jpg,webp,woff2}'], maximumFileSizeToCacheInBytes: 5_000_000, navigateFallback: 'index.html' },
      manifest: {
        name: 'Sổ Tập – Nhật ký tập gym', short_name: 'Sổ Tập', lang: 'vi',
        description: 'Thư viện 340 bài tập gym và boxing, giáo án và nhật ký tập gym, chạy offline.',
        start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
        background_color: '#101318', theme_color: '#101318',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
