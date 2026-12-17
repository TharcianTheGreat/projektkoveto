import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// base './' lets the built site run from any sub-path (e.g. GitHub Pages: /projektkoveto/).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    // Makes the app installable (home-screen icon, own window) and lets it open without internet.
    VitePWA({
      // 'prompt': a new version waits until the user presses "Frissítés" (see UpdatePrompt),
      // so the page never reloads in the middle of typing.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Projektkövető',
        short_name: 'Projektek',
        description: 'Területek, projektek, lépések — egy helyen.',
        lang: 'hu',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#efe5d3',
        theme_color: '#efe5d3',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Only the app's own files are stored; data requests always go to the server.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
