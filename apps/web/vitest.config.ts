import { defineConfig } from 'vitest/config';

// Osobno od vite.config.ts, żeby testy logiki nie uruchamiały serwera Cloudflare.
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
