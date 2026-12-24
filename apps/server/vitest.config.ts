import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Testy działają w tym samym środowisku co serwer: z prawdziwym obiektem pokoju i zapisem.
export default defineConfig({
  define: { __COMMIT__: JSON.stringify('testy') },
  plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })],
});
