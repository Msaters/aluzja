import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { offline } from './offline.ts';

// Strona i serwer gry działają lokalnie pod jednym adresem.
export default defineConfig({
  // Wersję podaje Cloudflare przy budowaniu. Widać ją pod /api/health.
  define: {
    __COMMIT__: JSON.stringify(process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 7) ?? 'lokalna'),
  },
  plugins: [react(), offline(), cloudflare({ configPath: '../server/wrangler.jsonc' })],
});
