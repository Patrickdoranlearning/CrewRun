import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// CrewRun PWA (Wave 5 — Phase 12). Installable + offline-capable so crews on
// poor-signal sites keep working (closes SPEC Open Question #1).
//
// - registerType 'autoUpdate': new builds activate automatically.
// - Precache the built app shell + assets (globPatterns) so a cold load works
//   with no network. The heavy lazy chunks (map/recharts/pdf) are excluded from
//   precache so they don't bloat the critical path — they stay runtime-cached
//   on first use instead (the `assets-*` runtime rule below).
// - Runtime-cache the Esri satellite tiles + OSM label tiles so a previously
//   viewed site map still renders offline.
// - devOptions.enabled so the SW is active on the :5173 dev server too.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // We register the SW ourselves in main.tsx (so we can also kick off the
      // offline write-queue sync), so don't auto-inject a registration script.
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'CrewRun',
        short_name: 'CrewRun',
        description: 'Plan landscape maintenance into daily crew runs — works offline on site.',
        theme_color: '#3B3B3B',
        background_color: '#3B3B3B',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache the app shell. Keep the heavy lazy chunks OUT of precache so
        // the install footprint stays lean; they're runtime-cached on demand.
        globPatterns: ['**/*.{js,css,html,svg,ico,woff2}'],
        // Keep the heavy lazy chunks (maps / charts / pdf) OUT of precache so
        // the install footprint stays lean and the critical path is just the
        // app shell. These are runtime-cached on first use instead (the
        // `lazy-app-chunks` rule below). Hashed filenames → match by prefix.
        globIgnores: [
          '**/MapCanvas-*.{js,css}',
          '**/SiteMapDialog-*.js',
          '**/SiteMiniMap-*.js',
          '**/ZoneMap-*.js',
          '**/RevenueCharts-*.js',
          '**/jspdf*.js',
          '**/html2canvas*.js',
          '**/purify.es-*.js',
          '**/index.es-*.js',
          '**/VisitReportView-*.{js,css}',
          '**/SiteHistory-*.{js,css}',
        ],
        navigateFallback: 'index.html',
        // Don't fall back to index.html for the SW or asset requests.
        navigateFallbackDenylist: [/^\/api/, /\/[^/?]+\.[^/]+$/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Esri World Imagery satellite raster tiles — cache so a viewed map
            // still shows with no network. Opaque cross-origin responses, so
            // CacheFirst (no revalidation handshake needed).
            urlPattern: /^https:\/\/server\.arcgisonline\.com\/.*\/tile\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'esri-satellite-tiles',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // OSM label tiles (overlaid in the editor) — refresh in background.
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'osm-label-tiles',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Lazy app chunks excluded from precache — cache on first load so the
            // map/charts/pdf views work offline once visited.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && /\/assets\/.*\.(?:js|css)$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'lazy-app-chunks',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: {
        // Active SW on the dev server (:5173) so offline behaviour can be tested
        // without a production build.
        enabled: true,
        type: 'module',
        navigateFallback: 'index.html',
      },
    }),
  ],
  server: {
    port: 5173,
  },
});
