import { expect, type Page, test } from '@playwright/test';
import { askThen, button, checkScreen, closeHistory } from './telefony';

/** Przytrzymuje przycisk, czyta sekret i puszcza. */
async function peekSecret(page: Page): Promise<string[]> {
  const hold = page.getByRole('button', { name: 'Przytrzymaj, żeby zobaczyć' });
  await expect(button(page, 'Odsłoń na dłużej')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await hold.hover();
  await page.mouse.down();
  await expect(page.getByRole('listitem').first()).toBeVisible();
  const rows = await page.getByRole('listitem').allInnerTexts();
  await page.mouse.up();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  return rows.map((row) => row.replace(/\s+/g, ' ').trim());
}

async function handOver(page: Page, title: string): Promise<string[]> {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  const next = page.getByRole('button', { name: 'Zasłoń i przekaż dalej' });
  await expect(next).toBeDisabled();
  const secret = await peekSecret(page);
  await next.click();
  return secret;
}

const words = (rows: string[]) => rows.map((r) => r.replace(/^\d /, ''));
const digits = (rows: string[]) => rows.map((r) => r[0] ?? '');

/** Rozpoczyna turę i zostaje na ekranie wspólnym, gdzie zaznacza się wynik. */
async function playTurn(page: Page, team: string): Promise<void> {
  await handOver(page, `Podchodzi podpowiadający ${team}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Skojarzenia ${team}`);
}

test('cała partia na jednym telefonie', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await expect(button(page, 'Trafienia do wygranej: 2')).toHaveAttribute('aria-pressed', 'true');
  await checkScreen(page);
  await button(page, 'Zaczynamy').click();

  const morning = await handOver(page, 'Podchodzi drużyna A');
  const evening = await handOver(page, 'Podchodzi drużyna B');
  expect(new Set([...words(morning), ...words(evening)]).size).toBe(8);

  // Runda 1: informator widzi domyślnie same cyfry.
  const code = await handOver(page, 'Podchodzi podpowiadający drużyny A');
  expect(code).toHaveLength(3);
  for (const row of code) expect(row).toMatch(/^[1-4]$/);

  await expect(page.getByText('Runda 1')).toBeVisible();
  // Wieczorna jeszcze nie losowała, więc podejrzeć można tylko układ Porannej.
  await expect(button(page, 'Układ')).toHaveCount(1);
  await expect(button(page, 'Hasła')).toHaveCount(2);
  for (const word of [...words(morning), ...words(evening)])
    await expect(page.getByText(word, { exact: true })).toHaveCount(0);
  await checkScreen(page);

  // Ustawienia są pod ręką także w trakcie partii.
  await button(page, 'Ustawienia gry').click();
  await expect(button(page, 'Liczenie punktów: Ręcznie')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Podpowiadający widzi: Numery i hasła').click();
  await button(page, 'Zapisz i graj dalej').click();
  await button(page, 'Układ').click();
  for (const row of await peekSecret(page)) expect(morning).toContain(row);
  await button(page, 'Wróć do stołu').click();

  // Domyślnie wynik ustala się w rozmowie, więc typów nie ma gdzie wpisać.
  // Nie ma też czego odsłaniać, bo układ podaje na głos informator.
  await expect(button(page, 'Wpiszcie typy')).toHaveCount(0);
  await expect(button(page, 'Odsłoń układ')).toHaveCount(0);
  await page.getByRole('button', { name: /^Pomyłka drużyny A/ }).click();
  await expect(page.getByRole('button', { name: /^Pomyłka drużyny A/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: /^Trafienie/ })).toHaveCount(0);
  const slips = page.getByRole('region', { name: 'Drużyna A' }).getByText(/^Pomyłki/);
  await expect(slips.locator('..')).toContainText('1');
  await button(page, 'Teraz tura drużyny B').click();
  await playTurn(page, 'drużyny B');
  // Układ zakończonej tury trafia do tabeli, a jej rozwinięcie nie rusza planszy.
  await expect(page.getByRole('cell')).toHaveCount(0);
  const board = async () => [
    await page.getByRole('heading', { level: 1 }).boundingBox(),
    await page.locator('summary').boundingBox(),
  ];
  const before = await board();
  await page.getByText('Poprzednie układy').click();
  await expect(page.getByRole('cell', { name: digits(code).join('-') })).toBeVisible();
  expect(await board()).toEqual(before);
  await closeHistory(page);

  // W niskim oknie lista się nie mieści, więc zamiast przewijania otwiera się okno.
  const size = page.viewportSize() ?? { width: 390, height: 844 };
  await page.setViewportSize({ ...size, height: 520 });
  await page.getByText('Poprzednie układy').click();
  const list = page.getByRole('dialog', { name: 'Poprzednie układy' });
  await expect(list.getByRole('cell', { name: digits(code).join('-') })).toBeVisible();
  await closeHistory(page);
  await expect(list).toHaveCount(0);
  await page.setViewportSize(size);
  await button(page, 'Następna runda').click();

  // Runda 2: odświeżenie strony nie gubi partii ani nie odsłania sekretu.
  await playTurn(page, 'drużyny A');
  await button(page, 'Teraz tura drużyny B').click();
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await handOver(page, 'Podchodzi podpowiadający drużyny B');
  await button(page, 'Hasła').first().click();
  expect(await peekSecret(page)).toEqual(morning);
  await button(page, 'Wróć do stołu').click();
  await page.getByRole('button', { name: /^Trafienie dla drużyny A/ }).click();
  await expect(page.getByRole('button', { name: /^Trafienie dla drużyny A/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await button(page, 'Następna runda').click();

  // Runda 3: drugi przeciek kończy partię.
  await playTurn(page, 'drużyny A');
  await button(page, 'Teraz tura drużyny B').click();
  await playTurn(page, 'drużyny B');
  await page.getByRole('button', { name: /^Trafienie dla drużyny A/ }).click();
  await checkScreen(page);
  await button(page, 'Zakończ grę').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wygrywa drużyna A');
  expect(await page.getByRole('listitem').allInnerTexts()).toEqual([
    ...words(morning),
    ...words(evening),
  ]);
  await checkScreen(page);

  await button(page, 'Zagraj rewanż').click();
  const fresh = await handOver(page, 'Podchodzi drużyna A');
  expect(words(fresh).some((w) => words(morning).includes(w))).toBe(false);
  expect(errors).toEqual([]);
});

test('jedna wpadka z ustawień kończy partię po turach obu redakcji', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Pomyłki do przegranej: 1').click();
  await button(page, 'Trafienia do wygranej: 5').click();
  await button(page, 'Rywale zgadują od rundy: 1').click();
  await button(page, 'Podpowiadający widzi: Numery i hasła').click();
  await checkScreen(page);
  await button(page, 'Zaczynamy').click();
  const topics = await handOver(page, 'Podchodzi drużyna A');
  await handOver(page, 'Podchodzi drużyna B');
  const code = await handOver(page, 'Podchodzi podpowiadający drużyny A');
  expect(code).toHaveLength(3);
  for (const row of code) expect(topics).toContain(row);
  await page.getByRole('button', { name: /^Pomyłka drużyny A/ }).click();
  await expect(page.getByRole('button', { name: /^Trafienie dla drużyny B/ })).toBeVisible();
  await checkScreen(page);
  await button(page, 'Teraz tura drużyny B').click();
  await playTurn(page, 'drużyny B');
  await button(page, 'Zakończ grę').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wygrywa drużyna B');
  await button(page, 'Wróć na start').click();
  await button(page, 'Gra na jednym urządzeniu').click();
  await expect(button(page, 'Pomyłki do przegranej: 1')).toHaveAttribute('aria-pressed', 'true');
});

test('typów jednej redakcji nie widać, gdy typuje druga, a punkty liczą się same', async ({
  page,
}) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Liczenie punktów: Automatycznie').click();
  await button(page, 'Rywale zgadują od rundy: 1').click();
  await checkScreen(page);
  await button(page, 'Zaczynamy').click();
  await handOver(page, 'Podchodzi drużyna A');
  await handOver(page, 'Podchodzi drużyna B');
  const code = digits(await handOver(page, 'Podchodzi podpowiadający drużyny A'));
  await expect(button(page, 'Odsłoń układ')).toHaveCount(0);
  await button(page, 'Wpiszcie typy').click();

  const title = page.getByRole('heading', { level: 1 });
  const chosen = page.getByRole('button', { pressed: true });
  const guess = async (team: string, numbers: string[]) => {
    await expect(title).toHaveText(`Typuje ${team}`);
    await expect(chosen).toHaveCount(0);
    await button(page, 'Zaczynamy typować').click();
    await expect(chosen).toHaveCount(0);
    await expect(button(page, 'Zatwierdź i zasłoń')).toBeDisabled();
    for (const [i, n] of numbers.entries())
      await button(page, `Skojarzenie ${i + 1}: ${n}`).click();
    await expect(chosen).toHaveCount(3);
    await checkScreen(page);
  };
  await guess('drużyna B', code);
  // Odświeżenie w trakcie wpisywania znów zasłania typy.
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await expect(title).toHaveText('Typuje drużyna B');
  await expect(chosen).toHaveCount(0);
  await button(page, 'Zaczynamy typować').click();
  await button(page, 'Zatwierdź i zasłoń').click();
  await guess('drużyna A', [...code].reverse());
  await button(page, 'Zatwierdź i zasłoń').click();

  await expect(title).toHaveText('Skojarzenia drużyny A');
  await expect(chosen).toHaveCount(0);
  await button(page, 'Odsłoń układ').click();
  const result = page.getByRole('region', { name: 'Układ drużyny A' });
  // Łącznik w układzie nie pozwala przełamać go na dwa wiersze.
  const typed = (numbers: string[]) => `typ ${numbers.join('-\u2060')}`;
  await expect(result.getByRole('listitem')).toHaveText([
    `Pomyłka drużyny A, ${typed([...code].reverse())}`,
    'Trafienie dla drużyny B, trafiony typ',
  ]);
  // Punktów nie da się zmienić przypadkiem, dopiero po wybraniu „Popraw wynik”.
  await expect(result.getByRole('button')).toHaveText(['Popraw wynik']);
  await checkScreen(page);
  await button(page, 'Popraw wynik').click();
  const hit = page.getByRole('button', { name: /^Trafienie dla drużyny B/ });
  await expect(hit).toHaveAttribute('aria-pressed', 'true');
  await hit.click();
  await checkScreen(page);
  await button(page, 'Gotowe').click();
  await expect(result.getByRole('listitem').last()).toHaveText(
    `Drużyna B nie odgadła układu, ${typed(code)}`,
  );
  await expect(page.getByRole('region', { name: 'Drużyna B' })).toContainText('Trafienia0');
});

test('bez punktów aplikacja prowadzi grę, a kończą ją gracze', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Liczenie punktów: Bez punktów').click();
  await expect(button(page, 'Trafienia do wygranej: 2')).toHaveCount(0);
  await button(page, 'Zaczynamy').click();
  await handOver(page, 'Podchodzi drużyna A');
  await handOver(page, 'Podchodzi drużyna B');
  await handOver(page, 'Podchodzi podpowiadający drużyny A');
  await expect(page.getByText('Trafienia')).toHaveCount(0);
  await expect(button(page, 'Odsłoń układ')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^(Pomyłka|Trafienie)/ })).toHaveCount(0);
  await button(page, 'Teraz tura drużyny B').click();
  await playTurn(page, 'drużyny B');
  await checkScreen(page);
  await button(page, 'Zakończ grę').click();
  await checkScreen(page);
  await button(page.getByRole('dialog'), 'Gramy dalej').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Skojarzenia drużyny B');
  await askThen(page, 'Zakończ grę', 'Zakończ');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Koniec gry');
  await expect(page.getByRole('listitem')).toHaveCount(8);
});

test('sekret zasłania się po utracie fokusu i działa z klawiatury', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Zaczynamy').click();
  const hold = page.getByRole('button', { name: 'Przytrzymaj, żeby zobaczyć' });
  await hold.focus();
  await page.keyboard.down('Space');
  await expect(page.getByRole('listitem')).toHaveCount(4);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await page.keyboard.up('Space');
  await expect(button(page, 'Zasłoń i przekaż dalej')).toBeEnabled();
});

test('sekret można odsłonić na dłużej jednym kliknięciem', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Zaczynamy').click();
  const secret = page.getByRole('listitem');
  const pin = button(page, 'Odsłoń na dłużej');
  const cover = button(page, 'Kliknij, żeby zasłonić');

  // Zostaje bez trzymania i znika po drugim kliknięciu.
  await pin.click();
  await expect(cover).toBeFocused();
  await page.waitForTimeout(500);
  await expect(secret).toHaveCount(4);
  await checkScreen(page);
  await cover.click();
  await expect(secret).toHaveCount(0);

  // Wyjście z gry zasłania samo.
  await pin.click();
  await expect(secret).toHaveCount(4);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(secret).toHaveCount(0);

  // Z klawiatury, także przy przytrzymanym Enterze.
  await pin.focus();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(secret).toHaveCount(4);
  await page.keyboard.press('Enter');
  await expect(secret).toHaveCount(0);

  // Następna drużyna zaczyna od zasłony, choć poprzednia zostawiła hasła na wierzchu.
  await pin.click();
  await button(page, 'Zasłoń i przekaż dalej').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Podchodzi drużyna B');
  await expect(secret).toHaveCount(0);
  await expect(button(page, 'Zasłoń i przekaż dalej')).toBeDisabled();
});

test('drużyny mogą mieć własne nazwy na wszystkich ekranach', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await page.getByLabel('Pierwsza drużyna').fill('Nocne Marki');
  await page.getByLabel('Druga drużyna').fill('nocne marki');
  await expect(page.getByRole('alert')).toHaveText('Drużyny muszą mieć różne nazwy.');
  await expect(button(page, 'Zaczynamy')).toBeDisabled();
  await page.getByLabel('Druga drużyna').fill('Bardzo Długie Nazwy!');
  await checkScreen(page);
  await button(page, 'Zaczynamy').click();

  await handOver(page, 'Podchodzi drużyna Nocne Marki');
  await handOver(page, 'Podchodzi drużyna Bardzo Długie Nazwy!');
  await playTurn(page, 'drużyny Nocne Marki');
  await expect(page.getByRole('region', { name: 'Bardzo Długie Nazwy!' })).toBeVisible();
  await expect(page.getByText(/drużyn[ay] [AB]\b/i)).toHaveCount(0);
  await checkScreen(page);

  // Nazwę można poprawić w trakcie partii, a puste pole przywraca domyślną.
  await button(page, 'Ustawienia gry').click();
  await expect(page.getByLabel('Pierwsza drużyna')).toHaveValue('Nocne Marki');
  await page.getByLabel('Pierwsza drużyna').fill('');
  await button(page, 'Zapisz i graj dalej').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Skojarzenia drużyny A');
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await expect(page.getByRole('region', { name: 'Bardzo Długie Nazwy!' })).toBeVisible();
});

test('zapisaną partię można porzucić małą ikoną, dopiero po potwierdzeniu', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Trafienia do wygranej: 1').click();
  await button(page, 'Zaczynamy').click();
  await handOver(page, 'Podchodzi drużyna A');
  await page.reload();
  await expect(page.getByText('Zapisana partia, runda 1')).toBeVisible();
  await checkScreen(page);

  await button(page, 'Porzuć partię').click();
  const ask = page.getByRole('dialog', { name: 'Porzucić partię?' });
  await ask.getByRole('button', { name: 'Zostaw' }).click();
  await expect(ask).toHaveCount(0);
  await expect(button(page, 'Wróć do partii')).toBeVisible();

  await button(page, 'Porzuć partię').click();
  await ask.getByRole('button', { name: 'Porzuć' }).click();
  await expect(ask).toHaveCount(0);
  await expect(button(page, 'Wróć do partii')).toHaveCount(0);
  await page.reload();
  await expect(button(page, 'Gra na jednym urządzeniu')).toBeVisible();
  await expect(page.getByText(/^Zapisana partia/)).toHaveCount(0);

  // Ustawienia porzuconej partii zostają na następną.
  await button(page, 'Gra na jednym urządzeniu').click();
  await expect(button(page, 'Trafienia do wygranej: 1')).toHaveAttribute('aria-pressed', 'true');
});

test('partia zapisana jeszcze z motywem gra dalej zwykłymi słowami', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Zaczynamy').click();
  await page.evaluate(() => {
    const key = 'przeciek:jedno-urzadzenie';
    const saved = JSON.parse(localStorage.getItem(key) ?? '');
    saved.session.state.rules.theme = 'cynk';
    localStorage.setItem(key, JSON.stringify(saved));
    localStorage.setItem('przeciek:motyw', 'cynk');
  });
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await handOver(page, 'Podchodzi drużyna A');
  await handOver(page, 'Podchodzi drużyna B');
  await playTurn(page, 'drużyny A');
});

test('można wybrać paczki haseł, a po partii ocenić hasła', async ({ page }) => {
  // Oceny z testów nie mogą trafić do wyników prawdziwych graczy.
  if (process.env.GAME_URL)
    await page.route('**/api/ratings', (route) => route.fulfill({ status: 204 }));
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  const pack = (name: string) => button(page, new RegExp(`^${name}`));
  await expect(pack('Klasyczna')).toHaveAttribute('aria-pressed', 'true');
  // Ostatniej wybranej paczki nie da się wyłączyć.
  await pack('Klasyczna').click();
  await expect(pack('Klasyczna')).toHaveAttribute('aria-pressed', 'true');
  await pack('Dwa słowa').click();
  await expect(pack('Dwa słowa')).toHaveAttribute('aria-pressed', 'true');
  await pack('Klasyczna').click();
  await expect(pack('Klasyczna')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Liczenie punktów: Bez punktów').click();
  await checkScreen(page);
  await button(page, 'Zaczynamy').click();

  const morning = words(await handOver(page, 'Podchodzi drużyna A'));
  for (const topic of morning) expect(topic).toMatch(/^\S+ \S+$/);
  const evening = words(await handOver(page, 'Podchodzi drużyna B'));
  await handOver(page, 'Podchodzi podpowiadający drużyny A');
  await button(page, 'Teraz tura drużyny B').click();
  await playTurn(page, 'drużyny B');
  await askThen(page, 'Zakończ grę', 'Zakończ');

  await button(page, 'Oceńcie hasła').click();
  const sheet = page.getByRole('dialog', { name: 'Oceńcie hasła' });
  await expect(sheet.getByRole('listitem')).toHaveCount(8);
  await expect(button(sheet, 'Wyślij oceny')).toBeDisabled();
  const [good = '', undone = ''] = morning;
  const [bad = ''] = evening;
  await button(sheet, `${good}: Fajne`).click();
  await button(sheet, `${bad}: Słabe`).click();
  // Drugie dotknięcie cofa ocenę.
  await button(sheet, `${undone}: Słabe`).click();
  await button(sheet, `${undone}: Słabe`).click();
  await checkScreen(page);

  // Bez internetu oceny zostają na ekranie i można wysłać je później.
  await page.route('**/api/ratings', (route) => route.abort(), { times: 1 });
  await button(sheet, 'Wyślij oceny').click();
  await expect(sheet.getByRole('alert')).toContainText('Nie udało się wysłać ocen');
  const sent = page.waitForRequest('**/api/ratings');
  await button(sheet, 'Wyślij oceny').click();
  expect((await sent).postDataJSON()).toEqual({
    votes: [
      { word: good, good: true },
      { word: bad, good: false },
    ],
  });
  await expect(page.getByText('Dziękujemy, oceny zapisane.')).toBeVisible();
  await expect(button(page, 'Oceńcie hasła')).toHaveCount(0);
  await checkScreen(page);
});

test('numery można wybrać z klawiatury', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Liczenie punktów: Automatycznie').click();
  await button(page, 'Rywale zgadują od rundy: 1').click();
  await button(page, 'Zaczynamy').click();
  for (const who of ['drużyna A', 'drużyna B', 'podpowiadający drużyny A'])
    await handOver(page, `Podchodzi ${who}`);
  await button(page, 'Wpiszcie typy').click();
  await button(page, 'Zaczynamy typować').click();

  const title = page.getByRole('heading', { level: 1 });
  const confirm = button(page, 'Zatwierdź i zasłoń');
  const typed = (n: number, slot: number) =>
    expect(page.getByRole('button', { name: `Weź skojarzenie ${slot}, numer ${n}` })).toBeVisible();
  await page.keyboard.press('3');
  await typed(3, 1);
  // Zajęty numer i Enter przed końcem niczego nie zmieniają.
  await page.keyboard.press('3');
  await page.keyboard.press('Enter');
  await page.keyboard.press('1');
  await typed(1, 2);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('4');
  await typed(4, 2);
  await expect(confirm).toBeDisabled();
  await page.keyboard.press('2');
  await typed(2, 3);
  await expect(confirm).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(title).toHaveText('Typuje drużyna A');

  // Po kliknięciu myszą Enter naciska kliknięte pole, więc niczego nie zatwierdzi przypadkiem.
  await button(page, 'Zaczynamy typować').click();
  for (const [i, n] of [1, 2, 3].entries())
    await button(page, `Skojarzenie ${i + 1}: ${n}`).click();
  await page.keyboard.press('Enter');
  await expect(title).toHaveText('Układ drużyny A');
  await expect(confirm).toBeDisabled();
});

for (const viewport of [
  { width: 1530, height: 736 },
  { width: 1912, height: 920 },
])
  test(`w oknie ${viewport.width}×${viewport.height} gra zajmuje szeroki ekran i nie wymaga przewijania`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'dotyczy tylko komputera');
    /** Jaką część szerokości okna zajmuje treść od lewej do prawej krawędzi. */
    const fits = async () => {
      const { high, used } = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('main h1, main button')].map((e) =>
          e.getBoundingClientRect(),
        );
        const left = Math.min(...boxes.map((b) => b.left));
        const right = Math.max(...boxes.map((b) => b.right));
        const page = document.documentElement;
        return {
          high: page.scrollHeight - page.clientHeight,
          used: (right - left) / page.clientWidth,
        };
      });
      expect(high).toBeLessThanOrEqual(0);
      expect(used).toBeGreaterThan(0.75);
      await checkScreen(page);
    };
    await page.setViewportSize(viewport);
    await page.goto('/');
    await button(page, 'Gra na jednym urządzeniu').click();
    await button(page, 'Liczenie punktów: Automatycznie').click();
    await button(page, 'Rywale zgadują od rundy: 1').click();
    await button(page, 'Zaczynamy').click();
    await fits();
    await handOver(page, 'Podchodzi drużyna A');
    await handOver(page, 'Podchodzi drużyna B');
    const code = digits(await handOver(page, 'Podchodzi podpowiadający drużyny A'));
    await fits();
    await button(page, 'Wpiszcie typy').click();
    for (const team of ['B', 'A']) {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Typuje drużyna ${team}`);
      await button(page, 'Zaczynamy typować').click();
      for (const [i, digit] of code.entries())
        await button(page, `Skojarzenie ${i + 1}: ${digit}`).click();
      await fits();
      await button(page, 'Zatwierdź i zasłoń').click();
    }
    await button(page, 'Odsłoń układ').click();
    await fits();
  });
