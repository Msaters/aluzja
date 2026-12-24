import { expect, type Page, test } from '@playwright/test';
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
  expect(manifest).toMatchObject({ name: 'Aluzja', display: 'standalone', start_url: '/' });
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
  await expect(title(page)).toHaveText('Podchodzi drużyna A');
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

/** Podstawia `navigator.install` z nowych przeglądarek albo go usuwa, żeby sprawdzić starsze. */
const withInstall = (page: Page, how: 'brak' | 'zgoda' | 'zamknięte' | 'odmowa') =>
  page.addInitScript((how) => {
    const install = async () => {
      document.body.dataset.asked = String(Number(document.body.dataset.asked ?? 0) + 1);
      if (how === 'odmowa') throw new DOMException('', 'AbortError');
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (how === 'zamknięte') throw new DOMException('', 'AbortError');
    };
    Object.defineProperty(navigator, 'install', { value: how === 'brak' ? undefined : install });
  }, how);

/** Chrome zgłasza gotowość dopiero po dłuższej wizycie, więc udajemy to zdarzenie. */
const ready = (page: Page) =>
  page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, { prompt: async () => document.body.setAttribute('data-prompted', '') });
    window.dispatchEvent(event);
  });

test('jedno kliknięcie od razu otwiera okienko instalacji', async ({ page }) => {
  await withInstall(page, 'zgoda');
  await page.goto('/');
  await button(page, INSTALL).dblclick();
  await expect(page.locator('body')).toHaveAttribute('data-asked', '1');
  await expect(button(page, INSTALL)).toHaveCount(0);
  await expect(title(page)).toHaveText('Aluzja');
});

test('po zamknięciu okienka można zapytać jeszcze raz', async ({ page }) => {
  await withInstall(page, 'zamknięte');
  await page.goto('/');
  for (const asked of ['1', '2']) {
    await button(page, INSTALL).click();
    await expect(page.locator('body')).toHaveAttribute('data-asked', asked);
    await page.waitForTimeout(700);
    await expect(title(page)).toHaveText('Aluzja');
  }
});

test('gdy przeglądarka odmawia okienka, gra tłumaczy krok po kroku', async ({ page }) => {
  await withInstall(page, 'odmowa');
  await page.goto('/');
  await button(page, INSTALL).click();
  await expect(title(page)).toHaveText(INSTALL);
  await expect(page.getByText('iPhone i iPad')).toBeVisible();
});

test('w starszej przeglądarce przycisk pojawia się, gdy pozwoli ona na instalację', async ({
  page,
}) => {
  await withInstall(page, 'brak');
  await page.goto('/');
  // Prawdziwe zdarzenie mogłoby nas wyprzedzić, a gra ma czekać na to udawane.
  await page.evaluate(() =>
    window.addEventListener(
      'beforeinstallprompt',
      (e) => e.isTrusted && e.stopImmediatePropagation(),
      true,
    ),
  );
  await button(page, INSTALL).click();
  await expect(title(page)).toHaveText(INSTALL);
  await expect(page.getByText(/przycisk pojawi się tutaj/)).toBeVisible();
  await checkScreen(page);
  await ready(page);
  await checkScreen(page);
  await button(page, 'Zainstaluj').click();
  await expect(page.locator('body')).toHaveAttribute('data-prompted', '');
  await expect(title(page)).toHaveText('Aluzja');

  // Zgłoszenie działa tylko raz, więc po odmowie wraca instrukcja, a nie martwy przycisk.
  await button(page, INSTALL).click();
  await expect(title(page)).toHaveText(INSTALL);
  await button(page, 'Wróć').click();
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(button(page, INSTALL)).toHaveCount(0);
});
