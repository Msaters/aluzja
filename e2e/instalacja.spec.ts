import { expect, test } from '@playwright/test';
import { button, checkScreen, title } from './telefony';

const INSTALL = 'Zainstaluj na tym urządzeniu';

test('opis aplikacji ma nazwę, własne okno i ikony w podanych rozmiarach', async ({ page }) => {
  await page.goto('/');
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel=manifest]');
    const manifest = await (await fetch(link?.href ?? '')).json();
    const icons = [];
    for (const { src, sizes, purpose } of manifest.icons) {
      const image = new Image();
      image.src = src;
      await image.decode();
      icons.push({ purpose, declared: sizes, real: `${image.width}x${image.height}` });
    }
    return { ...manifest, icons };
  });
  expect(manifest).toMatchObject({ name: 'Przeciek', display: 'standalone', start_url: '/' });
  for (const { declared, real } of manifest.icons) expect(real).toBe(declared);
  const sizes = manifest.icons.map((i: { declared: string }) => i.declared);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
});

test('po pierwszej wizycie gra na jednym urządzeniu działa bez internetu', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Zaczynamy').click();
  await expect(title(page)).toHaveText('Podchodzi Redakcja Poranna');
  expect(await page.evaluate(() => document.fonts.check('16px "Gabarito Variable"'))).toBe(true);

  // Pokój potrzebuje serwera, więc bez internetu gra mówi, co się stało.
  await page.goto('/');
  await button(page, 'Gra na kilku urządzeniach').click();
  await page.getByLabel('Twoje imię').fill('Ola');
  await button(page, 'Załóż pokój').click();
  await expect(page.getByRole('alert')).toContainText('Serwer nie odpowiada');
  await context.setOffline(false);
  await button(page, 'Załóż pokój').click();
  await expect(title(page)).toHaveText('Pokój');
  expect(errors).toEqual([]);
});

test('przycisk instalacji pyta przeglądarkę, a bez niej tłumaczy krok po kroku', async ({
  page,
}) => {
  await page.goto('/');
  await button(page, INSTALL).click();
  await expect(title(page)).toHaveText(INSTALL);
  await expect(page.getByText('iPhone i iPad')).toBeVisible();
  await checkScreen(page);
  await button(page, 'Wróć').click();

  // Chrome zgłasza gotowość dopiero po dłuższej wizycie, więc udajemy to zdarzenie.
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, { prompt: async () => document.body.setAttribute('data-asked', '') });
    window.dispatchEvent(event);
  });
  await button(page, INSTALL).click();
  await expect(page.locator('body')).toHaveAttribute('data-asked', '');
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(button(page, INSTALL)).toHaveCount(0);
});
