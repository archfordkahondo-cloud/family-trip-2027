import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves this repository at https://<user>.github.io/family-trip-2027/
const BASE = '/family-trip-2027/';

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'robots.txt'],
      manifest: {
        name: 'Family Trip 2027',
        short_name: 'Trip 2027',
        description: 'Our 2027 caravan trip around Australia',
        start_url: BASE,
        scope: BASE,
        id: BASE,
        display: 'standalone',
        background_color: '#f3e9d7',
        theme_color: '#b5532a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell, template CSVs (itinerary and day trips), the Australia outline and day-trip road routes are saved for offline use.
        // The photo manifest (captions and credits) is saved too; the photos themselves are not, see below.
        globPatterns: ['**/*.{js,css,html,svg,png,csv,geojson,txt}', 'data/*.json', 'trip-photo-galleries.json'],
        // config.json is checked online first so a new Sheet link is picked up, with a saved copy for offline.
        globIgnores: ['config.json'],
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // A regex, not a function: functions are copied into sw.js without access to BASE.
            urlPattern: /\/family-trip-2027\/config\.json$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'app-config', networkTimeoutSeconds: 5, expiration: { maxEntries: 2 } },
          },
          {
            // Destination photos: served from the offline photo cache when someone has downloaded them
            // (📷 Photos in the app), otherwise from the network. Viewing a photo never saves it:
            // the cache name must match PHOTO_CACHE in src/lib/photoCache.ts.
            urlPattern: /\/family-trip-2027\/trip-photos\//,
            handler: async ({ request }: { request: Request }) => {
              const saved = await caches.match(request, { cacheName: 'trip-photos-v1' });
              return saved ?? fetch(request);
            },
          },
          // Deliberately no rule for tile.openstreetmap.org: OSM tiles are never saved for offline use.
        ],
      },
    }),
  ],
});
