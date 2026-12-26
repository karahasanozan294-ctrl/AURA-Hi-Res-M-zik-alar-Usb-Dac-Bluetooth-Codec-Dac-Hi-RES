import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const isNativeContainerBuild =
    process.env.ELECTRON_BUILD === 'true' || process.env.CAPACITOR_BUILD === 'true';
  const nativePwaStubPlugin = {
    name: 'native-pwa-stub',
    resolveId(id: string) {
      if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
    },
    load(id: string) {
      if (id === '\0virtual:pwa-register') return 'export function registerSW() {}';
    },
  };

  return {
    plugins: [
      react(),
      tailwindcss(),
      isNativeContainerBuild
        ? nativePwaStubPlugin
        : VitePWA({
          registerType: 'autoUpdate',
        devOptions: {
          enabled: false,
        },
        includeAssets: ['apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'favicon.ico', 'robots.txt', 'sitemap.xml'],
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/\.well-known\//, /^\/privacy\.html$/, /^\/privacy$/, /^\/robots\.txt$/, /^\/sitemap\.xml$/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-stylesheets',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-webfonts',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        manifest: {
          id: '/',
          name: 'AURA Hi RES Müzik Çalar',
          short_name: 'AURA Hi RES',
          description: 'Subwoofer bas motoru, frekans crossover ayarı, dinamik bas işlemcisi, 16/24/32-bit ve 48/96/192/748 kHz ses çıkışlı müzik çalar.',
          lang: 'tr',
          dir: 'ltr',
          categories: ['music', 'entertainment', 'utilities'],
          theme_color: '#111113',
          background_color: '#111113',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          prefer_related_applications: false,
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
