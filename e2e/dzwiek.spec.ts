import { expect, test } from '@playwright/test';
import {
  button,
  checkScreen,
  closePhones,
  createRoom,
  heard,
  joinByLink,
  listen,
  phone,
  title,
} from './telefony';

/** Po czym poznać dźwięki w każdym stylu: wysokości ich tonów w hercach. */
const NOTES = {
  // `turn` to najwyższa składowa sygnału „Twoja kolej”. Start partii jej nie ma.
  skupienie: { turn: 4699, tap: [587, 1175], tick: 880, timeUp: 440 },
  stol: { turn: 3524, tap: [330, 1320, 3300], tick: 660, timeUp: 330 },
};
const notes = () => NOTES[test.info().project.name.startsWith('stol') ? 'stol' : 'skupienie'];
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
  await expect.poll(() => heard(ola.page)).toContain(notes().turn);
  expect(await heard(ewa.page)).not.toContain(notes().turn);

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
  await expect.poll(() => heard(ewa.page)).toContain(notes().turn);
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
  // Zegar ruszy z nowym czasem dopiero, gdy serwer go potwierdzi.
  await expect(button(page, 'Czas na ruch: 1:00')).toHaveAttribute('aria-pressed', 'true');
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
  const { tick, timeUp } = notes();
  const played = await heard(page);
  expect(played.filter((hz) => hz === tick).length).toBeGreaterThanOrEqual(5);
  expect(played.filter((hz) => hz === timeUp)).toHaveLength(3);
});

test('przycisk stuka raz i ustępuje ważniejszym dźwiękom', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await listen(page);
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await expect.poll(() => heard(page)).toEqual(notes().tap);
  await button(page, 'Liczenie punktów: Automatycznie').click();
  await button(page, 'Rywale zgadują od rundy: 1').click();
  await button(page, 'Zaczynamy').click();
  for (let i = 0; i < 3; i++) {
    await button(page, 'Odsłoń na dłużej').click();
    await button(page, 'Zasłoń i przekaż dalej').click();
  }
  await button(page, 'Wpiszcie typy').click();
  await button(page, 'Zaczynamy typować').click();
  // Stuknięcie przychodzi chwilę po kliknięciu.
  await page.waitForTimeout(100);
  await heard(page);
  await button(page, 'Skojarzenie 1: 2').click();
  await expect(button(page, 'Skojarzenie 1: 2')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(100);
  expect(await heard(page)).toEqual(notes().tap);
  // Kliknięcie obok przycisku i pomocnicze ikony są ciche.
  await title(page).click();
  await button(page, 'Ciemne kolory').click();
  await page.waitForTimeout(100);
  expect(await heard(page)).toEqual([]);
  // Zatwierdzenie ma własny dźwięk, więc już nie stuka.
  await button(page, 'Skojarzenie 2: 3').click();
  await button(page, 'Skojarzenie 3: 4').click();
  await expect(page.getByRole('button', { pressed: true })).toHaveCount(3);
  await page.waitForTimeout(100);
  await heard(page);
  await button(page, 'Zatwierdź i zasłoń').click();
  await page.waitForTimeout(100);
  const sent = await heard(page);
  expect(sent).toContain(notes().turn);
  expect(sent).not.toEqual(expect.arrayContaining(notes().tap));
});

test('Skupienie i Stół brzmią inaczej od razu po zmianie stylu', async ({ page }) => {
  await listen(page);
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  for (const [name, style] of [
    ['Skupienie', 'skupienie'],
    ['Stół', 'stol'],
  ] as const) {
    await page.waitForTimeout(100);
    await heard(page);
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect.poll(() => heard(page)).toEqual(NOTES[style].tap);
  }
});
