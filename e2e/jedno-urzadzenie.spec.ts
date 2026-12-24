import { expect, type Page, test } from '@playwright/test';
import { button, checkScreen } from './telefony';

/** Przytrzymuje przycisk, czyta sekret i puszcza. */
async function peekSecret(page: Page): Promise<string[]> {
  const hold = page.getByRole('button', { name: 'Przytrzymaj, żeby zobaczyć' });
  await expect(page.getByText('Zasłonięte')).toBeVisible();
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
  await handOver(page, `Podchodzi informator ${team}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Tropy ${team}`);
}

test('cała partia na jednym telefonie', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await expect(button(page, 'Przecieki do wygranej: 2')).toHaveAttribute('aria-pressed', 'true');
  await checkScreen(page);
  await button(page, 'Zaczynamy').click();

  const morning = await handOver(page, 'Podchodzi Redakcja Poranna');
  const evening = await handOver(page, 'Podchodzi Redakcja Wieczorna');
  expect(new Set([...words(morning), ...words(evening)]).size).toBe(8);

  // Runda 1: informator widzi domyślnie same cyfry.
  const code = await handOver(page, 'Podchodzi informator Porannej');
  expect(code).toHaveLength(3);
  for (const row of code) expect(row).toMatch(/^[1-4]$/);

  await expect(page.getByText('Runda 1')).toBeVisible();
  // Wieczorna jeszcze nie losowała, więc podejrzeć można tylko układ Porannej.
  await expect(button(page, 'Układ')).toHaveCount(1);
  await expect(button(page, 'Tematy')).toHaveCount(2);
  for (const word of [...words(morning), ...words(evening)])
    await expect(page.getByText(word, { exact: true })).toHaveCount(0);
  await checkScreen(page);

  // Ustawienia są pod ręką także w trakcie partii.
  await button(page, 'Ustawienia gry').click();
  await expect(button(page, 'Liczenie punktów: Ręcznie')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Informator widzi: Numery i tematy').click();
  await button(page, 'Zapisz i graj dalej').click();
  await button(page, 'Układ').click();
  for (const row of await peekSecret(page)) expect(morning).toContain(row);
  await button(page, 'Wróć do stołu').click();

  // Domyślnie wynik ustala się w rozmowie, więc typów nie ma gdzie wpisać.
  // Nie ma też czego odsłaniać, bo układ podaje na głos informator.
  await expect(button(page, 'Wpiszcie typy')).toHaveCount(0);
  await expect(button(page, 'Odsłoń układ')).toHaveCount(0);
  await page.getByRole('button', { name: /^Wpadka Porannej/ }).click();
  await expect(page.getByRole('button', { name: /^Wpadka Porannej/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: /^Przeciek/ })).toHaveCount(0);
  const slips = page.getByRole('region', { name: 'Poranna' }).getByText(/^Wpadki/);
  await expect(slips.locator('..')).toContainText('1');
  await button(page, 'Teraz tura Wieczornej').click();
  await playTurn(page, 'Wieczornej');
  // Układ zakończonej tury trafia do tabeli.
  await expect(page.getByRole('cell', { name: digits(code).join('-') })).toBeVisible();
  await button(page, 'Następna runda').click();

  // Runda 2: odświeżenie strony nie gubi partii ani nie odsłania sekretu.
  await playTurn(page, 'Porannej');
  await button(page, 'Teraz tura Wieczornej').click();
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await handOver(page, 'Podchodzi informator Wieczornej');
  await button(page, 'Tematy').first().click();
  expect(await peekSecret(page)).toEqual(morning);
  await button(page, 'Wróć do stołu').click();
  await page.getByRole('button', { name: /^Przeciek dla Porannej/ }).click();
  await expect(page.getByRole('button', { name: /^Przeciek dla Porannej/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await button(page, 'Następna runda').click();

  // Runda 3: drugi przeciek kończy partię.
  await playTurn(page, 'Porannej');
  await button(page, 'Teraz tura Wieczornej').click();
  await playTurn(page, 'Wieczornej');
  await page.getByRole('button', { name: /^Przeciek dla Porannej/ }).click();
  await checkScreen(page);
  await button(page, 'Zakończ grę').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wygrywa Redakcja Poranna');
  expect(await page.getByRole('listitem').allInnerTexts()).toEqual([
    ...words(morning),
    ...words(evening),
  ]);
  await checkScreen(page);

  await button(page, 'Zagraj rewanż').click();
  const fresh = await handOver(page, 'Podchodzi Redakcja Poranna');
  expect(words(fresh).some((w) => words(morning).includes(w))).toBe(false);
  expect(errors).toEqual([]);
});

test('jedna wpadka z ustawień kończy partię po turach obu redakcji', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Wpadki do przegranej: 1').click();
  await button(page, 'Przecieki do wygranej: 5').click();
  await button(page, 'Rywale zgadują od rundy: 1').click();
  await button(page, 'Informator widzi: Numery i tematy').click();
  await checkScreen(page);
  await button(page, 'Zaczynamy').click();
  const topics = await handOver(page, 'Podchodzi Redakcja Poranna');
  await handOver(page, 'Podchodzi Redakcja Wieczorna');
  const code = await handOver(page, 'Podchodzi informator Porannej');
  expect(code).toHaveLength(3);
  for (const row of code) expect(topics).toContain(row);
  await page.getByRole('button', { name: /^Wpadka Porannej/ }).click();
  await expect(page.getByRole('button', { name: /^Przeciek dla Wieczornej/ })).toBeVisible();
  await checkScreen(page);
  await button(page, 'Teraz tura Wieczornej').click();
  await playTurn(page, 'Wieczornej');
  await button(page, 'Zakończ grę').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wygrywa Redakcja Wieczorna');
  await button(page, 'Wróć na start').click();
  await button(page, 'Gra na jednym urządzeniu').click();
  await expect(button(page, 'Wpadki do przegranej: 1')).toHaveAttribute('aria-pressed', 'true');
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
  await handOver(page, 'Podchodzi Redakcja Poranna');
  await handOver(page, 'Podchodzi Redakcja Wieczorna');
  const code = digits(await handOver(page, 'Podchodzi informator Porannej'));
  await expect(button(page, 'Odsłoń układ')).toHaveCount(0);
  await button(page, 'Wpiszcie typy').click();

  const title = page.getByRole('heading', { level: 1 });
  const chosen = page.getByRole('button', { pressed: true });
  const guess = async (team: string, numbers: string[]) => {
    await expect(title).toHaveText(`Typuje Redakcja ${team}`);
    await expect(chosen).toHaveCount(0);
    await button(page, 'Zaczynamy typować').click();
    await expect(chosen).toHaveCount(0);
    await expect(button(page, 'Zatwierdź i zasłoń')).toBeDisabled();
    for (const [i, n] of numbers.entries()) await button(page, `Trop ${i + 1}: ${n}`).click();
    await expect(chosen).toHaveCount(3);
    await checkScreen(page);
  };
  await guess('Wieczorna', code);
  // Odświeżenie w trakcie wpisywania znów zasłania typy.
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await expect(title).toHaveText('Typuje Redakcja Wieczorna');
  await expect(chosen).toHaveCount(0);
  await button(page, 'Zaczynamy typować').click();
  await button(page, 'Zatwierdź i zasłoń').click();
  await guess('Poranna', [...code].reverse());
  await button(page, 'Zatwierdź i zasłoń').click();

  await expect(title).toHaveText('Tropy Porannej');
  await expect(chosen).toHaveCount(0);
  await button(page, 'Odsłoń układ').click();
  for (const name of [/^Wpadka Porannej/, /^Przeciek dla Wieczornej/])
    await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  await checkScreen(page);
});

test('bez punktów aplikacja prowadzi grę, a kończą ją gracze', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await button(page, 'Liczenie punktów: Bez punktów').click();
  await expect(button(page, 'Przecieki do wygranej: 2')).toHaveCount(0);
  await button(page, 'Zaczynamy').click();
  await handOver(page, 'Podchodzi Redakcja Poranna');
  await handOver(page, 'Podchodzi Redakcja Wieczorna');
  await handOver(page, 'Podchodzi informator Porannej');
  await expect(page.getByText('Przecieki')).toHaveCount(0);
  await expect(button(page, 'Odsłoń układ')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^(Wpadka|Przeciek)/ })).toHaveCount(0);
  await button(page, 'Teraz tura Wieczornej').click();
  await playTurn(page, 'Wieczornej');
  await checkScreen(page);
  await button(page, 'Zakończ grę').click();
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
  await expect(page.getByText(/Porann|Wieczorn/)).toHaveCount(0);
  await checkScreen(page);

  // Nazwę można poprawić w trakcie partii, a puste pole przywraca domyślną.
  await button(page, 'Ustawienia gry').click();
  await expect(page.getByLabel('Pierwsza drużyna')).toHaveValue('Nocne Marki');
  await page.getByLabel('Pierwsza drużyna').fill('');
  await button(page, 'Zapisz i graj dalej').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tropy Porannej');
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await expect(page.getByRole('region', { name: 'Bardzo Długie Nazwy!' })).toBeVisible();
});

test('partia w innym motywie mówi jego słowami od ustawień po wynik', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  await expect(button(page, 'Motyw: Przeciek')).toHaveAttribute('aria-pressed', 'true');
  for (const theme of [
    'Trzy po trzy',
    'Cynk',
    'Podsłuch',
    'Zmowa',
    'Na cztery wiatry',
    'Gołębnik',
    'Drugie dno',
  ]) {
    await button(page, `Motyw: ${theme}`).click();
    await expect(button(page, `Motyw: ${theme}`)).toHaveAttribute('aria-pressed', 'true');
    await checkScreen(page);
  }
  await expect(page.getByLabel('Pierwsza drużyna')).toHaveAttribute('placeholder', 'Walizki');
  await button(page, 'Rewizje do wygranej: 1').click();
  await button(page, 'Rywale zgadują od rundy: 1').click();
  await button(page, 'Liczenie punktów: Automatycznie').click();
  await button(page, 'Zaczynamy').click();

  await handOver(page, 'Podchodzi siatka Walizki');
  await handOver(page, 'Podchodzi siatka Parasole');
  await handOver(page, 'Podchodzi przemytnik Walizek');
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await expect(page.getByRole('region', { name: 'Parasole' })).toContainText('Konfiskaty');
  await expect(page.getByText(/redakcj|informator|wpadk|przeciek/i)).toHaveCount(0);
  await checkScreen(page);
});

test('można wybrać paczki haseł, a po partii ocenić hasła', async ({ page }) => {
  // Oceny z testów nie mogą trafić do wyników prawdziwych graczy.
  if (process.env.GAME_URL)
    await page.route('**/api/ratings', (route) => route.fulfill({ status: 204 }));
  await page.goto('/');
  await button(page, 'Gra na jednym urządzeniu').click();
  const pack = (name: string) => button(page, new RegExp(`^${name}`));
  await expect(pack('Klasyczna')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Wybrane hasła: 288.')).toBeVisible();
  // Ostatniej wybranej paczki nie da się wyłączyć.
  await pack('Klasyczna').click();
  await expect(pack('Klasyczna')).toHaveAttribute('aria-pressed', 'true');
  await pack('Dwa słowa').click();
  await expect(page.getByText('Wybrane hasła: 336.')).toBeVisible();
  await pack('Klasyczna').click();
  await expect(pack('Klasyczna')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Liczenie punktów: Bez punktów').click();
  await checkScreen(page);
  await button(page, 'Zaczynamy').click();

  const morning = words(await handOver(page, 'Podchodzi Redakcja Poranna'));
  for (const topic of morning) expect(topic).toMatch(/^\S+ \S+$/);
  const evening = words(await handOver(page, 'Podchodzi Redakcja Wieczorna'));
  await handOver(page, 'Podchodzi informator Porannej');
  await button(page, 'Teraz tura Wieczornej').click();
  await playTurn(page, 'Wieczornej');
  await button(page, 'Zakończ grę').click();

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
