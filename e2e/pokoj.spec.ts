import { type Browser, expect, type Page, test } from '@playwright/test';
import {
  askThen,
  button,
  checkScreen,
  chooseTheme,
  closePhones,
  createRoom,
  joinByLink,
  lost,
  phone,
  title,
} from './telefony';

/** Przytrzymuje przycisk i odczytuje sekret. */
async function peek(page: Page): Promise<string[]> {
  const secret = page.getByRole('listitem');
  await expect(secret).toHaveCount(0);
  await button(page, 'Przytrzymaj, żeby zobaczyć').hover();
  await page.mouse.down();
  await expect(secret.first()).toBeVisible();
  const rows = await secret.allInnerTexts();
  await page.mouse.up();
  await expect(secret).toHaveCount(0);
  return rows.map((row) => row.replace(/\s+/g, ' ').trim());
}
const words = (rows: string[]) => rows.map((r) => r.replace(/^\d /, ''));
const digits = (rows: string[]) => rows.map((r) => r[0] ?? '');

/** Zakłada pokój na jednym telefonie, dołącza drugim i zaczyna partię. */
async function startedGame(browser: Browser, settings: string[] = []) {
  const [ola, jan] = [await phone(browser), await phone(browser)];
  const link = await createRoom(ola.page, 'Ola');
  await joinByLink(jan.page, link, 'Jan');
  if (settings.length > 0) {
    await button(ola.page, 'Ustawienia gry').click();
    for (const name of settings) {
      await button(ola.page, name).click();
      await expect(button(ola.page, name)).toHaveAttribute('aria-pressed', 'true');
    }
    await button(ola.page, 'Gotowe').click();
  }
  await button(ola.page, 'Zaczynamy').click();
  const topics = [];
  for (const { page } of [ola, jan]) {
    topics.push(await peek(page));
    await checkScreen(page);
    await button(page, 'Przejdź do gry').click();
  }
  return { ola, jan, link, topics: topics as [string[], string[]] };
}

test.afterEach(closePhones);

test('cała partia na dwóch telefonach z ręcznym liczeniem', async ({ browser }) => {
  const [ola, jan] = [await phone(browser), await phone(browser)];
  const link = await createRoom(ola.page, 'Ola');
  await expect(button(ola.page, 'Zaczynamy')).toHaveCount(0);
  await checkScreen(ola.page);

  // Drugie takie samo imię odpada, a po zmianie można dołączyć.
  await joinByLink(jan.page, link, 'ola');
  await expect(jan.page.getByRole('alert')).toContainText('ma już takie imię');
  await jan.page.getByLabel('Twoje imię').fill('Jan');
  await button(jan.page, 'Dołącz').click();
  const evening = (page: Page) => page.getByRole('region', { name: 'drużyna B' });
  await expect(evening(ola.page)).toContainText('Jan');
  await expect(evening(jan.page)).toContainText('Ty');
  await expect(jan.page.getByText('Grę zacznie Ola.')).toBeVisible();

  // Ustawienia gospodarza od razu widzi drugi telefon.
  await button(ola.page, 'Ustawienia gry').click();
  await button(ola.page, 'Pomyłki do przegranej: 1').click();
  await button(ola.page, /^Polska/).click();
  await expect(button(ola.page, /^Polska/)).toHaveAttribute('aria-pressed', 'true');
  await checkScreen(ola.page);
  await button(ola.page, 'Gotowe').click();
  await expect(jan.page.getByText(/pomyłki do przegranej: 1/)).toContainText(
    'Hasła: Klasyczna, Polska.',
  );
  await button(ola.page, 'Zaczynamy').click();

  await expect(title(ola.page)).toHaveText('Hasła drużyny A');
  await expect(title(jan.page)).toHaveText('Hasła drużyny B');
  const morning = await peek(ola.page);
  const rivals = await peek(jan.page);
  expect(new Set([...morning, ...rivals]).size).toBe(8);
  await button(ola.page, 'Przejdź do gry').click();
  await button(jan.page, 'Przejdź do gry').click();

  // Tura Porannej: układ widzi tylko informator i tylko on kończy turę.
  await expect(title(ola.page)).toHaveText('Wasza tura');
  await expect(title(jan.page)).toHaveText('Tura drużyny A');
  await expect(button(jan.page, 'Ja podpowiadam')).toHaveCount(0);
  await button(ola.page, 'Ja podpowiadam').click();
  const code = await peek(ola.page);
  expect(code).toHaveLength(3);
  for (const row of code) expect(morning).toContain(row);
  await expect(button(jan.page, 'Przytrzymaj, żeby zobaczyć')).toHaveCount(0);
  await expect(button(jan.page, 'Teraz tura drużyny B')).toHaveCount(0);
  await expect(button(ola.page, 'Odsłoń układ')).toHaveCount(0);
  await checkScreen(ola.page);
  await checkScreen(jan.page);
  await button(ola.page, 'Teraz tura drużyny B').click();

  // Układ zakończonej tury jest już jawny, a tematy można podejrzeć ponownie.
  await expect(title(jan.page)).toHaveText('Wasza tura');
  await expect(jan.page.getByRole('cell')).toHaveCount(0);
  await jan.page.getByText('Poprzednie układy').click();
  await expect(
    jan.page.getByRole('cell', { name: digits(code).join('-'), exact: true }),
  ).toBeVisible();
  await button(jan.page, 'Nasze hasła').click();
  expect(await peek(jan.page)).toEqual(rivals);
  await button(jan.page, 'Przejdź do gry').click();

  await button(jan.page, 'Ja podpowiadam').click();
  await button(jan.page, /^Pomyłka drużyny B/).click();
  // Zaznaczony punkt widać od razu na drugim telefonie.
  await expect(ola.page.getByRole('region', { name: 'Drużyna B' })).toContainText('Pomyłki1');
  await button(jan.page, 'Zakończ grę').click();

  for (const { page, errors } of [ola, jan]) {
    await expect(title(page)).toHaveText('Wygrywa drużyna A');
    expect((await page.getByRole('listitem').allInnerTexts()).sort()).toEqual(
      [...words(morning), ...words(rivals)].sort(),
    );
    await checkScreen(page);
    expect(errors).toEqual([]);
  }

  // Rewanż zaczyna gospodarz, a każdy telefon zaczyna go od nowych tematów.
  await expect(button(jan.page, 'Zagraj rewanż')).toHaveCount(0);
  await button(ola.page, 'Zagraj rewanż').click();
  await expect(title(jan.page)).toHaveText('Hasła drużyny B');
  expect((await peek(jan.page)).some((row) => rivals.includes(row))).toBe(false);
});

test('przy automatycznym liczeniu każda redakcja typuje po kryjomu na swoim telefonie', async ({
  browser,
}) => {
  const { ola, jan } = await startedGame(browser, [
    'Liczenie punktów: Automatycznie',
    'Rywale zgadują od rundy: 1',
  ]);
  await button(ola.page, 'Ja podpowiadam').click();
  const code = digits(await peek(ola.page));
  for (const [i, n] of code.entries()) await button(jan.page, `Skojarzenie ${i + 1}: ${n}`).click();
  await expect(jan.page.getByRole('button', { pressed: true })).toHaveCount(3);
  await expect(ola.page.getByRole('button', { pressed: true })).toHaveCount(0);
  await button(jan.page, 'Zatwierdź typ').click();
  await expect(jan.page.getByText('Typ zatwierdzony.')).toBeVisible();

  for (const [i, n] of [...code].reverse().entries())
    await button(ola.page, `Skojarzenie ${i + 1}: ${n}`).click();
  await expect(button(ola.page, 'Odsłoń bez czekania na typy')).toBeVisible();
  await button(ola.page, 'Zatwierdź typ').click();
  await button(ola.page, 'Odsłoń układ').click();
  for (const { page } of [ola, jan]) {
    await expect(title(page)).toHaveText('Układ odsłonięty');
    await expect(page.getByRole('listitem')).toHaveText([
      /^Pomyłka drużyny A/,
      /^Trafienie dla drużyny B/,
    ]);
    await checkScreen(page);
  }
  // Poprawka z jednego telefonu od razu zmienia wynik na drugim.
  await button(ola.page, 'Popraw wynik').click();
  await button(ola.page, /^Pomyłka drużyny A/).click();
  await expect(jan.page.getByText('Drużyna A odgadła swój układ')).toBeVisible();
});

test('telefon po zerwaniu połączenia i odświeżeniu wraca na swoje miejsce', async ({ browser }) => {
  const { ola, jan, link } = await startedGame(browser);
  await jan.offline();
  await expect(lost(jan.page)).toBeVisible();
  await button(ola.page, 'Ja podpowiadam').click();
  await button(ola.page, 'Teraz tura drużyny B').click();
  await expect(title(jan.page)).toHaveText('Tura drużyny A');

  // Po powrocie telefon sam dogania partię.
  jan.online();
  await expect(title(jan.page)).toHaveText('Wasza tura', { timeout: 10_000 });
  await expect(lost(jan.page)).toHaveCount(0);

  await jan.page.reload();
  await expect(title(jan.page)).toHaveText('Wasza tura');
  await button(jan.page, 'Ja podpowiadam').click();
  await expect(button(jan.page, 'Następna runda')).toBeVisible();

  // Wyjście w trakcie partii zostawia miejsce, na które można wrócić ze startu.
  await askThen(jan.page, 'Wyjdź z pokoju', 'Wyjdź');
  await button(jan.page, /^Wróć do pokoju/).click();
  await expect(button(jan.page, 'Następna runda')).toBeVisible();

  // Ten sam link w nowej karcie pyta, czy wrócić, zamiast podszywać się pod gracza.
  const tab = await jan.page.context().newPage();
  await tab.goto(link);
  await button(tab, 'Wróć na swoje miejsce').click();
  await expect(title(tab)).toHaveText('Wasza tura');
});

test('szybkie zmiany ustawień nie giną, gdy serwer odpowiada wolno', async ({ browser }) => {
  const { page } = await phone(browser, 500);
  await chooseTheme(page, 'Cynk');
  await createRoom(page, 'Ola');
  await button(page, 'Ustawienia gry').click();
  await page.getByRole('button', { name: /^(Pomyłki|Niewypały) do przegranej: 1$/ }).click();
  await button(page, /^Polska/).click();
  await button(page, /^Dwa słowa/).click();
  await button(page, /^Klasyczna/).click();
  await button(page, 'Gotowe').click();
  await button(page, 'Ustawienia gry').click();
  // Nic nie wróciło do stanu sprzed zmian, gdy przyszła odpowiedź na pierwszą z nich.
  await page.waitForTimeout(1_500);
  await button(page, 'Gotowe').click();
  await button(page, 'Ustawienia gry').click();
  for (const name of ['Niewypały do przegranej: 1', /^Polska/, /^Dwa słowa/])
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, /^Klasyczna/)).toHaveAttribute('aria-pressed', 'false');
});

test('gra na żywo na jednym urządzeniu z dopisanymi graczami', async ({ page }) => {
  await createRoom(page, 'Ola');
  // Na żywo kod jest potrzebny dopiero wtedy, gdy dołącza drugi telefon.
  const code = page.getByRole('region', { name: 'Kod pokoju' });
  await expect(code).toHaveCount(0);
  await expect(page.getByText(/^Gra na żywo:/)).toHaveCount(0);

  const first = page.getByLabel('Dopisz osobę: drużyna A', { exact: true });
  const second = page.getByLabel('Dopisz osobę: drużyna B', { exact: true });
  await first.fill('Ewa');
  await first.press('Enter');
  await expect(page.getByText('Ewa', { exact: true })).toBeVisible();
  await second.fill('ewa');
  await second.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Takie imię już jest.');
  await second.fill('Jan');
  await button(page, '+ Dodaj: drużyna B').click();
  await second.fill('Pomyłka');
  await second.press('Enter');
  await button(page, 'Usuń: Pomyłka').click();
  await expect(page.getByText('Pomyłka', { exact: true })).toHaveCount(0);
  await checkScreen(page);
  await button(page, 'Dołącz drugi telefon').click();
  await expect(code).toBeVisible();
  await checkScreen(page);

  await button(page, 'Gramy na tym urządzeniu').click();
  for (const heading of ['Podchodzi drużyna A', 'Podchodzi drużyna B', 'Podchodzi Ola']) {
    await expect(title(page)).toHaveText(heading);
    await peek(page);
    await checkScreen(page);
    await button(page, 'Zasłoń i przekaż dalej').click();
  }
  await expect(page.getByText('Podpowiada Ola.')).toBeVisible();
  await button(page, 'Teraz tura drużyny B').click();
  // Jedna osoba w drużynie to nie kolejka, więc gra pyta o nią tak jak bez imion.
  await expect(title(page)).toHaveText('Podchodzi podpowiadający drużyny B');
  await peek(page);
  await button(page, 'Zasłoń i przekaż dalej').click();
  await button(page, 'Następna runda').click();
  await expect(title(page)).toHaveText('Podchodzi Ewa');

  // Pokój czeka razem z wpisanymi osobami.
  await page.goto('/');
  await button(page, /^Wróć do pokoju/).click();
  await expect(page.getByText('Ewa', { exact: true })).toBeVisible();
});

test('zmiana ustawień w trakcie partii dociera do wszystkich', async ({ browser }) => {
  const { ola, jan } = await startedGame(browser);
  await expect(button(jan.page, 'Ustawienia gry')).toHaveCount(0);
  await button(ola.page, 'Ustawienia gry').click();
  await button(ola.page, 'Liczenie punktów: Bez punktów').click();
  await button(ola.page, 'Gotowe').click();
  await expect(jan.page.getByText('Trafienia')).toHaveCount(0);
  await button(ola.page, 'Ja podpowiadam').click();
  await askThen(ola.page, 'Zakończ grę', 'Zakończ');
  await expect(title(jan.page)).toHaveText('Koniec gry');
});

test('dołączanie z kodem: literówka, zły kod i trwająca partia', async ({ browser, page }) => {
  const { link } = await startedGame(browser);
  const code = link.split('#')[1] ?? '';
  await page.goto('/');
  await button(page, 'Gra na kilku urządzeniach').click();
  await page.getByLabel('Twoje imię').fill('Ewa');
  const input = page.getByLabel('Kod pokoju');
  const problem = page.getByRole('alert');
  await input.fill('CDF');
  await button(page, 'Dołącz').click();
  await expect(problem).toContainText('Kod ma 6 znaków');
  await input.fill(code === 'CDF347' ? 'CDF349' : 'CDF347');
  await button(page, 'Dołącz').click();
  await expect(problem).toContainText('Nie ma pokoju o tym kodzie');
  await page.getByLabel('Kod pokoju').fill(` ${code.toLowerCase()} `);
  await button(page, 'Dołącz').click();
  await expect(problem).toContainText('trwa partia');
  await checkScreen(page);
});

test('w lobby można zmienić redakcję, wyjść i przekazać pokój', async ({ browser }) => {
  const [ola, jan] = [await phone(browser), await phone(browser)];
  const link = await createRoom(ola.page, 'Ola');
  await joinByLink(jan.page, link, 'Jan');
  await button(jan.page, 'Przejdź tutaj').click();
  const morning = ola.page.getByRole('region', { name: 'drużyna A' });
  await expect(morning).toContainText('Jan');
  await expect(button(ola.page, 'Zaczynamy')).toBeDisabled();

  await button(ola.page, 'Wyjdź z pokoju').click();
  await button(ola.page, 'Wyjdź').click();
  await expect(button(ola.page, 'Gra na kilku urządzeniach')).toBeVisible();
  await expect(button(ola.page, /^Wróć do pokoju/)).toHaveCount(0);
  await expect(jan.page.getByText('Ola')).toHaveCount(0);
  await expect(button(jan.page, 'Ustawienia gry')).toBeVisible();
});

test('drużyna wymyśla własną nazwę i widzą ją obie strony', async ({ browser }) => {
  const [ola, jan] = [await phone(browser), await phone(browser)];
  const link = await createRoom(ola.page, 'Ola');
  await joinByLink(jan.page, link, 'Jan');
  await button(ola.page, 'Zmień nazwę').click();
  await ola.page.getByLabel('Nazwa Waszej drużyny').fill('Bardzo Długie Nazwy!');
  await checkScreen(ola.page);
  await ola.page.keyboard.press('Enter');
  for (const { page } of [ola, jan])
    await expect(page.getByRole('region', { name: 'drużyna Bardzo Długie Nazwy!' })).toBeVisible();

  await button(jan.page, 'Zmień nazwę').click();
  const name = jan.page.getByLabel('Nazwa Waszej drużyny');
  await name.fill('bardzo dlugie nazwy!');
  await name.press('Enter');
  await expect(jan.page.getByRole('alert')).toHaveText('Drużyny muszą mieć różne nazwy.');
  await name.fill('Żbiki');
  await button(jan.page, 'Zapisz').click();
  await expect(ola.page.getByRole('region', { name: 'drużyna Żbiki' })).toBeVisible();
  await checkScreen(ola.page);

  await button(ola.page, 'Zaczynamy').click();
  await expect(title(ola.page)).toHaveText('Hasła drużyny Bardzo Długie Nazwy!');
  await button(jan.page, 'Przejdź do gry').click();
  await expect(title(jan.page)).toHaveText('Tura drużyny Bardzo Długie Nazwy!');
  await expect(jan.page.getByText(/drużyn[ay] [AB]\b/i)).toHaveCount(0);
  await checkScreen(jan.page);
});

test('przez internet cały pokój ma motyw gospodarza, a na żywo każdy ma swój', async ({
  browser,
}) => {
  const [ola, jan] = [await phone(browser), await phone(browser)];
  await chooseTheme(ola.page, 'Zmowa');
  await chooseTheme(jan.page, 'Cynk');
  const link = await createRoom(ola.page, 'Ola');
  await joinByLink(jan.page, link, 'Jan');
  await expect(ola.page.getByRole('region', { name: 'szajka Lisy' })).toBeVisible();
  await expect(jan.page.getByRole('region', { name: /Lisy/ })).toHaveCount(0);
  await button(ola.page, 'Tryb gry: Przez internet').click();
  for (const { page } of [ola, jan]) {
    await expect(page.getByRole('region', { name: 'szajka Lisy' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'szajka Kruki' })).toBeVisible();
    await checkScreen(page);
  }
  await expect(jan.page.getByText('Motyw: Zmowa.')).toBeVisible();
  await button(ola.page, 'Tryb gry: Na żywo').click();
  await expect(jan.page.getByRole('region', { name: /Lisy/ })).toHaveCount(0);
  // Własna nazwa wygrywa z nazwą z motywu.
  await button(jan.page, 'Zmień nazwę').click();
  await jan.page.getByLabel('Nazwa Waszej drużyny').fill('Żbiki');
  await button(jan.page, 'Zapisz').click();
  await expect(ola.page.getByRole('region', { name: 'drużyna Żbiki' })).toBeVisible();
  await button(jan.page, 'Zasady w skrócie').click();
  await expect(jan.page.getByText('jedna osoba zostaje hersztem')).toHaveCount(0);
  await button(jan.page, 'Zamknij').click();

  await button(ola.page, 'Zaczynamy').click();
  await expect(title(ola.page)).toHaveText('Hasła Lisów');
  await button(jan.page, 'Przejdź do gry').click();
  await expect(title(jan.page)).not.toHaveText('Tura Lisów');
  await checkScreen(jan.page);
});

test('start, zasady i dołączanie są czytelne na każdej szerokości', async ({ page }) => {
  await page.goto('/');
  // Przetłumaczone hasła i skojarzenia każdy widziałby inaczej.
  await expect(page.locator('html')).toHaveAttribute('translate', 'no');
  await checkScreen(page);
  await button(page, 'Grasz pierwszy raz? Zasady w skrócie').click();
  const rules = page.getByRole('dialog', { name: 'Zasady w skrócie' });
  await expect(rules.getByRole('listitem')).toHaveCount(5);
  await checkScreen(page);
  await rules.getByText('Szczegóły').click();
  await expect(rules.getByText('Przez internet')).toBeVisible();
  await checkScreen(page);
  await button(rules, 'Zamknij').click();
  await expect(rules).toHaveCount(0);

  // Kto wchodzi z zaproszenia, też może przeczytać zasady i nie traci wpisanego imienia.
  await page.goto('/#CDF347');
  await page.getByLabel('Twoje imię').fill('Ola');
  await checkScreen(page);
  await button(page, 'Zasady w skrócie').click();
  await expect(rules.getByRole('listitem')).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(rules).toHaveCount(0);
  await expect(page.getByLabel('Twoje imię')).toHaveValue('Ola');
});

test('gdy plik gry jeszcze nie dotarł na serwer, strona sama próbuje ponownie', async ({
  page,
}) => {
  let missing = 2;
  // Tak odpowiada Cloudflare tuż po wgraniu nowej wersji: stroną startową zamiast skryptu.
  await page.route(/\/(src\/main\.tsx|assets\/index-[^/]+\.js)/, (route) =>
    missing-- > 0
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
      : route.continue(),
  );
  await page.goto('/');
  const waiting = page.locator('html[data-waiting]');
  await expect(waiting).toHaveAttribute('data-waiting', /Wczytujemy nową wersję/);
  await expect(button(page, 'Gra na jednym urządzeniu')).toBeVisible({ timeout: 10_000 });
  await expect(waiting).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('przeciek:proby'))).toBe('0');
});
