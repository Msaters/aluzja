import { expect, type Page, test } from '@playwright/test';
import { button, checkScreen, closePhones, createRoom, joinByLink, phone } from './telefony';

// Każdy test zaczyna bez zapisanego wyglądu, także w zestawach grających w stylu Stół.
test.use({ storageState: { cookies: [], origins: [] }, colorScheme: 'light' });
test.afterEach(closePhones);

const look = (page: Page) =>
  page.evaluate(() => {
    const { style, mode } = document.documentElement.dataset;
    return `${style} ${mode}`;
  });
const styleButton = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}`) });

test('styl i kolory wybiera się przed grą, a wybór zostaje na urządzeniu', async ({ page }) => {
  await page.goto('/');
  expect(await look(page)).toBe('skupienie light');
  await button(page, 'Gra na jednym urządzeniu').click();
  await expect(styleButton(page, 'Skupienie')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Kolory: Jak w systemie')).toHaveAttribute('aria-pressed', 'true');

  await styleButton(page, 'Stół').click();
  await expect(styleButton(page, 'Stół')).toHaveAttribute('aria-pressed', 'true');
  await expect(styleButton(page, 'Skupienie')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Kolory: Ciemne').click();
  expect(await look(page)).toBe('stol dark');
  await checkScreen(page);

  await page.reload();
  expect(await look(page)).toBe('stol dark');
  await checkScreen(page);
  // Pasek przeglądarki ma kolor tła gry.
  const [bar, ground] = await page.evaluate(() => [
    document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    getComputedStyle(document.documentElement).getPropertyValue('--ground').trim(),
  ]);
  expect(bar).toBe(ground);
});

test('kolory jak w systemie zmieniają się razem z nim', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  expect(await look(page)).toBe('skupienie dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => look(page)).toBe('skupienie light');

  // Wybrany na stałe jasny ekran nie słucha systemu.
  await button(page, 'Wygląd i dźwięk Opcje').click();
  await button(page, 'Kolory: Jasne').click();
  await checkScreen(page);
  await button(page, 'Zamknij').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  expect(await look(page)).toBe('skupienie light');
});

test('w pokoju każdy ma swój wygląd', async ({ browser }) => {
  const [ola, jan] = await Promise.all([phone(browser), phone(browser)]);
  const link = await createRoom(ola.page, 'Ola');
  await joinByLink(jan.page, link, 'Jan');
  await styleButton(jan.page, 'Stół').click();
  await button(jan.page, 'Kolory: Ciemne').click();
  await checkScreen(jan.page);
  expect(await look(jan.page)).toBe('stol dark');
  expect(await look(ola.page)).toBe('skupienie light');
  expect([...ola.errors, ...jan.errors]).toEqual([]);
});

test('jeden przycisk na starcie i w pokoju przełącza kolory', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Ciemne kolory').click();
  expect(await look(page)).toBe('skupienie dark');
  await checkScreen(page);
  await createRoom(page, 'Ola');
  await button(page, 'Jasne kolory').click();
  expect(await look(page)).toBe('skupienie light');
  await expect(button(page, 'Kolory: Jasne')).toHaveAttribute('aria-pressed', 'true');
  await checkScreen(page);
  // Gdy decyduje system, przycisk też wie, który ekran jest teraz.
  await button(page, 'Kolory: Jak w systemie').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(button(page, 'Jasne kolory')).toBeVisible();
});

test('kreska pisania miga tylko w polach tekstowych', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na kilku urządzeniach').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS(
    'caret-color',
    'rgba(0, 0, 0, 0)',
  );
  await expect(page.getByLabel('Twoje imię')).not.toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
});

test('długie okno przewija się do końca, a „Zamknij” zostaje na górze', async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 420 });
  await page.goto('/');
  await button(page, /Zasady w skrócie/).click();
  const sheet = page.getByRole('dialog');
  // Kółka myszy nie ma w mobilnym WebKicie.
  await sheet.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect
    .poll(() => sheet.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop))
    .toBeLessThan(2);
  expect(await sheet.evaluate((e) => e.scrollTop)).toBeGreaterThan(50);
  await expect(button(sheet, 'Zamknij')).toBeInViewport({ ratio: 1 });
  await button(sheet, 'Zamknij').click();
  await expect(sheet).toHaveCount(0);
});
