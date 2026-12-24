import { type Browser, expect, type Page, test, type WebSocketRoute } from '@playwright/test';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const lost = (page: Page) => page.getByText('Brak połączenia. Próbujemy ponownie.');

async function noSidewaysScroll(page: Page): Promise<void> {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
}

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

interface Phone {
  page: Page;
  errors: string[];
  /** Zrywa połączenie i nie pozwala go odnowić aż do `online`. */
  offline: () => Promise<void>;
  online: () => void;
}

/** Osobny kontekst przeglądarki to osobne urządzenie. */
async function phone(browser: Browser): Promise<Phone> {
  const page = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let current: WebSocketRoute | undefined;
  let down = false;
  await page.routeWebSocket(/\/connect$/, (ws) => {
    if (down) return void ws.close({ code: 1013 });
    current = ws;
    ws.connectToServer();
  });
  return {
    page,
    errors,
    offline: async () => {
      down = true;
      await current?.close({ code: 1013 });
    },
    online: () => {
      down = false;
    },
  };
}

async function createRoom(page: Page, name: string): Promise<string> {
  await page.goto('/');
  await button(page, 'Gra na kilku telefonach').click();
  await page.getByLabel('Twoje imię').fill(name);
  await button(page, 'Załóż pokój').click();
  await expect(title(page)).toHaveText('Pokój');
  return page.url();
}

async function joinByLink(page: Page, link: string, name: string): Promise<void> {
  await page.goto(link);
  await page.getByLabel('Twoje imię').fill(name);
  await button(page, 'Dołącz').click();
}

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
    await noSidewaysScroll(page);
    await button(page, 'Przejdź do gry').click();
  }
  return { ola, jan, link, topics: topics as [string[], string[]] };
}

test('cała partia na dwóch telefonach z ręcznym liczeniem', async ({ browser }) => {
  const [ola, jan] = [await phone(browser), await phone(browser)];
  const link = await createRoom(ola.page, 'Ola');
  await expect(button(ola.page, 'Zaczynamy')).toBeDisabled();
  await noSidewaysScroll(ola.page);

  // Drugie takie samo imię odpada, a po zmianie można dołączyć.
  await joinByLink(jan.page, link, 'ola');
  await expect(jan.page.getByRole('alert')).toContainText('ma już takie imię');
  await jan.page.getByLabel('Twoje imię').fill('Jan');
  await button(jan.page, 'Dołącz').click();
  const evening = (page: Page) => page.getByRole('region', { name: 'Redakcja Wieczorna' });
  await expect(evening(ola.page)).toContainText('Jan');
  await expect(evening(jan.page)).toContainText('Ty');
  await expect(jan.page.getByText('Grę zacznie Ola.')).toBeVisible();

  // Ustawienia gospodarza od razu widzi drugi telefon.
  await button(ola.page, 'Ustawienia gry').click();
  await button(ola.page, 'Wpadki do przegranej: 1').click();
  await button(ola.page, 'Gotowe').click();
  await expect(jan.page.getByText(/wpadki do przegranej: 1/)).toBeVisible();
  await button(ola.page, 'Zaczynamy').click();

  await expect(title(ola.page)).toHaveText('Tematy Porannej');
  await expect(title(jan.page)).toHaveText('Tematy Wieczornej');
  const morning = await peek(ola.page);
  const rivals = await peek(jan.page);
  expect(new Set([...morning, ...rivals]).size).toBe(8);
  await button(ola.page, 'Przejdź do gry').click();
  await button(jan.page, 'Przejdź do gry').click();

  // Tura Porannej: układ widzi tylko informator i tylko on kończy turę.
  await expect(title(ola.page)).toHaveText('Wasza tura');
  await expect(title(jan.page)).toHaveText('Tura Porannej');
  await expect(button(jan.page, 'Ja podpowiadam')).toHaveCount(0);
  await button(ola.page, 'Ja podpowiadam').click();
  const code = await peek(ola.page);
  expect(code).toHaveLength(3);
  for (const row of code) expect(morning).toContain(row);
  await expect(button(jan.page, 'Przytrzymaj, żeby zobaczyć')).toHaveCount(0);
  await expect(button(jan.page, 'Teraz tura Wieczornej')).toHaveCount(0);
  await expect(button(ola.page, 'Odsłoń układ')).toHaveCount(0);
  await noSidewaysScroll(ola.page);
  await noSidewaysScroll(jan.page);
  await button(ola.page, 'Teraz tura Wieczornej').click();

  // Układ zakończonej tury jest już jawny, a tematy można podejrzeć ponownie.
  await expect(title(jan.page)).toHaveText('Wasza tura');
  await expect(
    jan.page.getByRole('cell', { name: digits(code).join('-'), exact: true }),
  ).toBeVisible();
  await button(jan.page, 'Nasze tematy').click();
  expect(await peek(jan.page)).toEqual(rivals);
  await button(jan.page, 'Przejdź do gry').click();

  await button(jan.page, 'Ja podpowiadam').click();
  await button(jan.page, /^Wpadka Wieczornej/).click();
  // Zaznaczony punkt widać od razu na drugim telefonie.
  await expect(ola.page.getByRole('region', { name: 'Wieczorna' })).toContainText('Wpadki1');
  await button(jan.page, 'Zakończ grę').click();

  for (const { page, errors } of [ola, jan]) {
    await expect(title(page)).toHaveText('Wygrywa Redakcja Poranna');
    expect((await page.getByRole('listitem').allInnerTexts()).sort()).toEqual(
      [...words(morning), ...words(rivals)].sort(),
    );
    await noSidewaysScroll(page);
    expect(errors).toEqual([]);
  }

  // Rewanż zaczyna gospodarz, a każdy telefon zaczyna go od nowych tematów.
  await expect(button(jan.page, 'Zagraj rewanż')).toHaveCount(0);
  await button(ola.page, 'Zagraj rewanż').click();
  await expect(title(jan.page)).toHaveText('Tematy Wieczornej');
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
  for (const [i, n] of code.entries()) await button(jan.page, `Trop ${i + 1}: ${n}`).click();
  await expect(jan.page.getByRole('button', { pressed: true })).toHaveCount(3);
  await expect(ola.page.getByRole('button', { pressed: true })).toHaveCount(0);
  await button(jan.page, 'Zatwierdź typ').click();
  await expect(jan.page.getByText('Typ zatwierdzony.')).toBeVisible();

  for (const [i, n] of [...code].reverse().entries())
    await button(ola.page, `Trop ${i + 1}: ${n}`).click();
  await expect(button(ola.page, 'Odsłoń bez czekania na typy')).toBeVisible();
  await button(ola.page, 'Zatwierdź typ').click();
  await button(ola.page, 'Odsłoń układ').click();
  for (const { page } of [ola, jan]) {
    await expect(title(page)).toHaveText('Układ odsłonięty');
    for (const name of [/^Wpadka Porannej/, /^Przeciek dla Wieczornej/])
      await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
    await noSidewaysScroll(page);
  }
});

test('telefon po zerwaniu połączenia i odświeżeniu wraca na swoje miejsce', async ({ browser }) => {
  const { ola, jan, link } = await startedGame(browser);
  await jan.offline();
  await expect(lost(jan.page)).toBeVisible();
  await button(ola.page, 'Ja podpowiadam').click();
  await button(ola.page, 'Teraz tura Wieczornej').click();
  await expect(title(jan.page)).toHaveText('Tura Porannej');

  // Po powrocie telefon sam dogania partię.
  jan.online();
  await expect(title(jan.page)).toHaveText('Wasza tura', { timeout: 10_000 });
  await expect(lost(jan.page)).toHaveCount(0);

  await jan.page.reload();
  await expect(title(jan.page)).toHaveText('Wasza tura');
  await button(jan.page, 'Ja podpowiadam').click();
  await expect(button(jan.page, 'Następna runda')).toBeVisible();

  // Wyjście w trakcie partii zostawia miejsce, na które można wrócić ze startu.
  await button(jan.page, 'Wyjdź z pokoju').click();
  await button(jan.page, 'Wyjdź').click();
  await button(jan.page, /^Wróć do pokoju/).click();
  await expect(button(jan.page, 'Następna runda')).toBeVisible();

  // Ten sam link w nowej karcie pyta, czy wrócić, zamiast podszywać się pod gracza.
  const tab = await jan.page.context().newPage();
  await tab.goto(link);
  await button(tab, 'Wróć na swoje miejsce').click();
  await expect(title(tab)).toHaveText('Wasza tura');
});

test('zmiana ustawień w trakcie partii dociera do wszystkich', async ({ browser }) => {
  const { ola, jan } = await startedGame(browser);
  await expect(button(jan.page, 'Ustawienia gry')).toHaveCount(0);
  await button(ola.page, 'Ustawienia gry').click();
  await button(ola.page, 'Liczenie punktów: Bez punktów').click();
  await button(ola.page, 'Gotowe').click();
  await expect(jan.page.getByText('Przecieki')).toHaveCount(0);
  await button(ola.page, 'Ja podpowiadam').click();
  await button(ola.page, 'Zakończ grę').click();
  await expect(title(jan.page)).toHaveText('Koniec gry');
});

test('dołączanie z kodem: literówka, zły kod i trwająca partia', async ({ browser, page }) => {
  const { link } = await startedGame(browser);
  const code = link.split('#')[1] ?? '';
  await page.goto('/');
  await button(page, 'Gra na kilku telefonach').click();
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
  await noSidewaysScroll(page);
});

test('w lobby można zmienić redakcję, wyjść i przekazać pokój', async ({ browser }) => {
  const [ola, jan] = [await phone(browser), await phone(browser)];
  const link = await createRoom(ola.page, 'Ola');
  await joinByLink(jan.page, link, 'Jan');
  await button(jan.page, 'Przejdź tutaj').click();
  const morning = ola.page.getByRole('region', { name: 'Redakcja Poranna' });
  await expect(morning).toContainText('Jan');
  await expect(button(ola.page, 'Zaczynamy')).toBeDisabled();

  await button(ola.page, 'Wyjdź z pokoju').click();
  await button(ola.page, 'Wyjdź').click();
  await expect(button(ola.page, 'Gra na kilku telefonach')).toBeVisible();
  await expect(button(ola.page, /^Wróć do pokoju/)).toHaveCount(0);
  await expect(jan.page.getByText('Ola')).toHaveCount(0);
  await expect(button(jan.page, 'Ustawienia gry')).toBeVisible();
});
