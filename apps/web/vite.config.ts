import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Strona i serwer gry działają lokalnie pod jednym adresem.
export default defineConfig({
  plugins: [react(), cloudflare({ configPath: '../server/wrangler.jsonc' })],
});
