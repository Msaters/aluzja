import { expect, type Page, test } from '@playwright/test';
import { button, checkScreen, closePhones, createRoom, joinByLink, phone, title } from './telefony';

/** Zapisuje na stronie wysokość każdego zagranego tonu, bo test nie słyszy głośnika. */
async function listen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const heard: number[] = [];
    Object.assign(window, { heard });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      heard.push(Math.round(this.frequency.value));
      start.call(this, when);
    };
  });
}
const heard = (page: Page) =>
  page.evaluate(() => (window as unknown as { heard: number[] }).heard.splice(0));

/** Najwyższa składowa sygnału „Twoja kolej”. Start partii jej nie ma. */
const TURN = 4699;
const YOUR_TURN = '● Twoja kolej | Aluzja';

test.afterEach(closePhones);

test('przez internet kolej słychać i widać w nazwie karty', async ({ browser }) => {
  const [ola, jan, ewa, adam] = await Promise.all([1, 2, 3, 4].map(() => phone(browser)));
  if (!ola || !jan || !ewa || !adam) throw new Error('Brak telefonów');
  const phones = [ola, jan, ewa, adam];
  for (const { page } of phones) await listen(page);
  const link = await createRoom(ola.page, 'Ola');
  await button(ola.page, 'Tryb gry: Przez internet').click();
  await joinByLink(jan.page, link, 'Jan');
  await joinByLink(ewa.page, link, 'Ewa');
  await joinByLink(adam.page, link, 'Adam');
  await expect(ola.page.getByText('Adam', { exact: true })).toBeVisible();
  for (const { page } of phones) await heard(page);
  await button(ola.page, 'Zaczynamy').click();

  // Podpowiadają pierwsze osoby z drużyn, a pozostałe czekają.
  await expect(title(ola.page)).toHaveText('Teraz podpowiadasz');
  await expect(ola.page).toHaveTitle(YOUR_TURN);
  await expect(jan.page).toHaveTitle(YOUR_TURN);
  await expect(ewa.page).toHaveTitle('Aluzja');
  await expect.poll(() => heard(ola.page)).toContain(TURN);
  expect(await heard(ewa.page)).not.toContain(TURN);

  // Ikony w rogu nie zasłaniają dziennika.
  const book = await button(ola.page, 'Dziennik').boundingBox();
  const icon = await button(ola.page, 'Zmień wygląd').boundingBox();
  if (!book || !icon) throw new Error('Brak przycisków');
  expect(icon.x >= book.x + book.width || icon.y >= book.y + book.height).toBe(true);

  // Wyciszenie działa od razu, a zmiana nazwy karty zostaje.
  await button(ewa.page, 'Dźwięk').click();
  const sheet = ewa.page.getByRole('dialog', { name: 'Dźwięk' });
  await button(sheet, 'Dźwięk: Brak').click();
  await checkScreen(ewa.page);
  await button(sheet, 'Zamknij').click();
  await heard(ewa.page);

  for (const { page } of [ola, jan]) {
    const inputs = page.getByRole('textbox', { name: /^Skojarzenie do numeru/ });
    for (const [i, input] of (await inputs.all()).entries()) await input.fill(`słowo ${i}`);
    await page.keyboard.press('Enter');
  }
  await expect(ewa.page).toHaveTitle(YOUR_TURN);
  await expect(ola.page).toHaveTitle('Aluzja');
  expect(await heard(ewa.page)).toEqual([]);

  // Po odświeżeniu wybór zostaje, a nazwa karty dalej przypomina o ruchu.
  await ewa.page.reload();
  await expect(ewa.page).toHaveTitle(YOUR_TURN);
  await button(ewa.page, 'Dźwięk').click();
  await expect(button(sheet, 'Dźwięk: Brak')).toHaveAttribute('aria-pressed', 'true');
  await button(sheet, 'Dźwięk: Głośno').click();
  expect(await heard(ewa.page)).toContain(TURN);
  expect(phones.flatMap((p) => p.errors)).toEqual([]);
});

test('na jednym urządzeniu zegar uprzedza o końcu czasu', async ({ page }) => {
  await listen(page);
  await page.clock.install();
  await createRoom(page, 'Ola');
  await page.getByRole('textbox', { name: 'Dopisz osobę: drużyna B' }).fill('Jan');
  await page.keyboard.press('Enter');
  await button(page, 'Ustawienia gry').click();
  await button(page, 'Czas na ruch: 1:00').click();
  await button(page, 'Gotowe').click();
  await button(page, 'Gramy na tym urządzeniu').click();
  for (let i = 0; i < 3; i++) {
    await button(page, 'Odsłoń na dłużej').click();
    await button(page, 'Zasłoń i przekaż dalej').click();
  }
  await expect(page.getByRole('timer')).toBeVisible();
  await heard(page);
  await page.clock.runFor(45_000);
  expect(await heard(page)).toEqual([]);
  await page.clock.runFor(20_000);
  // Uprzedzenie, trzy tyknięcia i sygnał końca czasu.
  const notes = await heard(page);
  expect(notes.filter((hz) => hz === 880).length).toBeGreaterThanOrEqual(5);
  expect(notes.filter((hz) => hz === 440)).toHaveLength(3);
});
