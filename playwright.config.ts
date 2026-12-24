import { defineConfig, devices } from '@playwright/test';

/** Z `GAME_URL` testy sprawdzają grę wgraną do internetu zamiast uruchamiać własną. */
const deployed = process.env.GAME_URL;
const url = deployed ?? 'http://localhost:5180';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  timeout: 20_000,
  expect: { timeout: 4_000 },
  use: { baseURL: url, actionTimeout: 4_000, trace: 'retain-on-failure' },
  webServer: deployed
    ? undefined
    : {
        command: 'npm run dev -w @przeciek/web -- --port 5180 --strictPort',
        url,
        reuseExistingServer: !process.env.CI,
      },
  projects: [
    { name: 'telefon', use: { ...devices['Pixel 7'] } },
    {
      name: 'waski-telefon',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } },
    },
    { name: 'komputer', use: { ...devices['Desktop Chrome'] } },
  ],
});
