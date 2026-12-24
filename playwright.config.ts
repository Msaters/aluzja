import { defineConfig, devices } from '@playwright/test';

/** Z `GAME_URL` testy sprawdzają grę wgraną do internetu zamiast uruchamiać własną. */
const deployed = process.env.GAME_URL;
const url = deployed ?? 'http://localhost:5180';

/** Każdy zestaw testów udaje inny adres IP, żeby razem nie trafiły na limit zakładania pokoi. */
const address = (n: number) =>
  deployed ? {} : { extraHTTPHeaders: { 'cf-connecting-ip': `192.0.2.${n}` } };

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
    { name: 'telefon', use: { ...devices['Pixel 7'], ...address(1) } },
    {
      name: 'waski-telefon',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 }, ...address(2) },
    },
    { name: 'komputer', use: { ...devices['Desktop Chrome'], ...address(3) } },
    // Silniki iPhone'a i Firefoksa. Lokalnie: `ALL_BROWSERS=1` po ich zainstalowaniu.
    ...(process.env.ALL_BROWSERS
      ? [
          { name: 'iphone', use: { ...devices['iPhone 15'], ...address(4) } },
          { name: 'firefox', use: { ...devices['Desktop Firefox'], ...address(5) } },
        ]
      : []),
  ],
});
