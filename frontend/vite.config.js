import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  build: {
    target: ['es2015', 'safari12'], // Поддръжка за по-стари браузъри включително iPhone 6 Plus
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: false, // Запазваме console.log за debugging
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'SmartCamper Dashboard',
        short_name: 'SmartCamper',
        description: 'SmartCamper Control Dashboard',
        theme_color: '#2c3e50',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          },
          // TODO: Добави PNG икони за най-добра поддръжка:
          // - pwa-192x192.png (192x192)
          // - pwa-512x512.png (512x512)
          // Виж README_PWA_ICONS.md за инструкции
        ]
      },
      injectManifest: false,
      strategies: 'generateSW',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
  server: {
    // README imports live outside frontend/ and are bundled as raw text.
    fs: {
      allow: [".", ".."],
    },
    // Default localhost — stable on macOS/Cursor sandbox. For phone on LAN: VITE_DEV_HOST=0.0.0.0 npm run dev
    host: process.env.VITE_DEV_HOST || "127.0.0.1",
    port: Number(process.env.VITE_DEV_PORT || 5174),
    strictPort: false,
    watch: {
      usePolling: true,
      interval: 100,
    },
    hmr: {
      overlay: true,
    },
  },
})
