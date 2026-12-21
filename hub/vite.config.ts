import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { zikimApps } from './build/zikimApps.ts';

export default defineConfig(({ command, mode }) => {
  // 'prod' unless told otherwise, so a dev-only app can't reach residents by accident (ADR 0010).
  const hubEnv =
    process.env.VITE_HUB_ENV === 'dev' || mode === 'dev' || command === 'serve' ? 'dev' : 'prod';
  return {
    // Sub-path when hosted under a folder, e.g. GitHub Pages at /ZikimHub/.
    base: process.env.VITE_BASE ?? '/',
    plugins: [react(), zikimApps(fileURLToPath(new URL('../apps', import.meta.url)), hubEnv)],
    define: { 'import.meta.env.VITE_HUB_ENV': JSON.stringify(hubEnv) },
    server: { port: 5173, strictPort: true },
    build: { sourcemap: true },
  };
});
