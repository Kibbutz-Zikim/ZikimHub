import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { zikimApps } from './build/zikimApps.ts';

export default defineConfig(({ command, mode }) => {
  // 'prod' unless told otherwise, so a dev-only app can't reach residents by accident (ADR 0010).
  const hubEnv =
    process.env.VITE_HUB_ENV === 'dev' || mode === 'dev' || command === 'serve' ? 'dev' : 'prod';
  return {
    // Sub-path when hosted under a folder, e.g. GitHub Pages at /ZikimHub/.
    base: process.env.VITE_BASE ?? '/',
    plugins: [
      react(),
      zikimApps(fileURLToPath(new URL('../apps', import.meta.url)), hubEnv),
      // Installable app (PWA): home-screen icon, opens full screen, starts offline (ADR 0002).
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false, // registered in src/keepUpToDate.ts
        includeAssets: ['brand/zikim-mark.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'זיקים שלנו',
          short_name: 'זיקים',
          description: 'כל מה שקורה בזיקים, במקום אחד',
          lang: 'he',
          dir: 'rtl',
          start_url: '.',
          scope: '.',
          display: 'standalone',
          background_color: '#faf6ef',
          theme_color: '#0f6a9e',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'icons/maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Cache the app itself so it opens offline; never cache data (Supabase is another origin).
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallback: 'index.html',
          // Needed because of `injectRegister: false`: without them, a new version waits until every
          // open copy of the app is closed, and reloading doesn't help.
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        },
      }),
    ],
    define: { 'import.meta.env.VITE_HUB_ENV': JSON.stringify(hubEnv) },
    server: { port: 5173, strictPort: true },
    build: { sourcemap: true },
  };
});
