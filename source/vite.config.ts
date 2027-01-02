import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative addresses and one flat folder, so the app works under any path, such as name.github.io/heute/.
  base: './',
  build: { outDir: 'site', assetsDir: '', target: 'es2020' },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        name: 'Heute',
        short_name: 'Heute',
        description: 'One German task at a time.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f1412',
        theme_color: '#0f1412',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\.apk$/],
        cleanupOutdatedCaches: true,
        // Only these names change with their content. Everything else, above all index.html, has to be
        // fetched again in an update. The plugin's own rule takes every file for one of these, because there is no assets folder.
        dontCacheBustURLsMatching: /-[\w-]{8}\.(?:js|css|woff2)$/,
      },
    }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.{ts,tsx}'], restoreMocks: true },
})
