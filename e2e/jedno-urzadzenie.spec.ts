import { expect, type Page, test } from '@playwright/test';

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

async function noSidewaysScroll(page: Page): Promise<void> {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
}

const words = (rows: string[]) => rows.map((r) => r.replace(/^\d /, ''));
const digits = (rows: string[]) => rows.map((r) => r[0] ?? '');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Rozgrywa turę bez zaznaczania typów i zostaje na wyniku. */
async function playTurn(page: Page, team: string): Promise<void> {
  await handOver(page, `Podchodzi informator ${team}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Tropy ${team}`);
  await button(page, 'Odsłoń układ').click();
}

test('cała partia na jednym telefonie', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await button(page, 'Nowa gra').click();
  await expect(button(page, 'Przecieki do wygranej: 2')).toHaveAttribute('aria-pressed', 'true');
  await noSidewaysScroll(page);
  await button(page, 'Zaczynamy').click();

  const morning = await handOver(page, 'Podchodzi Redakcja Poranna');
  const evening = await handOver(page, 'Podchodzi Redakcja Wieczorna');
  expect(new Set([...words(morning), ...words(evening)]).size).toBe(8);

  // Runda 1: informator widzi domyślnie same cyfry, a zły typ sam daje wpadkę.
  const code = await handOver(page, 'Podchodzi informator Porannej');
  expect(code).toHaveLength(3);
  for (const row of code) expect(row).toMatch(/^[1-4]$/);

  await expect(page.getByText('Runda 1')).toBeVisible();
  // Wieczorna jeszcze nie losowała, więc podejrzeć można tylko układ Porannej.
  await expect(button(page, 'Układ')).toHaveCount(1);
  await expect(button(page, 'Tematy')).toHaveCount(2);
  for (const word of [...words(morning), ...words(evening)])
    await expect(page.getByText(word, { exact: true })).toHaveCount(0);
  await noSidewaysScroll(page);

  await button(page, 'Zaznacz typy').click();
  const [a, b, c] = digits(code);
  for (const [i, n] of [b, a, c].entries())
    await button(page, `Typuje Poranna, Trop ${i + 1}: ${n}`).click();
  await noSidewaysScroll(page);
  await expect(button(page, 'Typuje Wieczorna, Trop 1: 1')).toHaveCount(0);
  await button(page, 'Odsłoń układ').click();
  await expect(page.getByText(digits(code).join('-'), { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Wpadka Porannej/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: /^Przeciek/ })).toHaveCount(0);
  await button(page, 'Teraz tura Wieczornej').click();
  await playTurn(page, 'Wieczornej');
  await button(page, 'Następna runda').click();

  // Runda 2: odświeżenie strony nie gubi partii ani nie odsłania sekretu.
  await playTurn(page, 'Porannej');
  await button(page, 'Teraz tura Wieczornej').click();
  await page.reload();
  await button(page, 'Wróć do partii').click();
  const eveningCode = await handOver(page, 'Podchodzi informator Wieczornej');
  await button(page, 'Tematy').first().click();
  expect(await peekSecret(page)).toEqual(morning);
  await button(page, 'Wróć do stołu').click();
  // Typują obie redakcje. Poranna trafia układ rywali i sama dostaje przeciek.
  await button(page, 'Zaznacz typy').click();
  for (const team of ['Poranna', 'Wieczorna'])
    for (const [i, n] of digits(eveningCode).entries())
      await button(page, `Typuje ${team}, Trop ${i + 1}: ${n}`).click();
  await noSidewaysScroll(page);
  await button(page, 'Odsłoń układ').click();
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
  await noSidewaysScroll(page);
  await button(page, 'Zakończ grę').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wygrywa Redakcja Poranna');
  expect(await page.getByRole('listitem').allInnerTexts()).toEqual([
    ...words(morning),
    ...words(evening),
  ]);
  await noSidewaysScroll(page);

  await button(page, 'Zagraj rewanż').click();
  const fresh = await handOver(page, 'Podchodzi Redakcja Poranna');
  expect(words(fresh).some((w) => words(morning).includes(w))).toBe(false);
  expect(errors).toEqual([]);
});

test('jedna wpadka z ustawień kończy partię po turach obu redakcji', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Nowa gra').click();
  await button(page, 'Wpadki do przegranej: 1').click();
  await button(page, 'Przecieki do wygranej: 5').click();
  await button(page, 'Rywale zgadują od rundy: 1').click();
  await button(page, 'Informator widzi: Numery i tematy').click();
  await noSidewaysScroll(page);
  await button(page, 'Zaczynamy').click();
  const topics = await handOver(page, 'Podchodzi Redakcja Poranna');
  await handOver(page, 'Podchodzi Redakcja Wieczorna');
  const code = await handOver(page, 'Podchodzi informator Porannej');
  expect(code).toHaveLength(3);
  for (const row of code) expect(topics).toContain(row);
  await button(page, 'Odsłoń układ').click();
  await page.getByRole('button', { name: /^Wpadka Porannej/ }).click();
  await expect(page.getByRole('button', { name: /^Przeciek dla Wieczornej/ })).toBeVisible();
  await noSidewaysScroll(page);
  await button(page, 'Teraz tura Wieczornej').click();
  await playTurn(page, 'Wieczornej');
  await button(page, 'Zakończ grę').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wygrywa Redakcja Wieczorna');
  await button(page, 'Wróć na start').click();
  await button(page, 'Nowa gra').click();
  await expect(button(page, 'Wpadki do przegranej: 1')).toHaveAttribute('aria-pressed', 'true');
});

test('sekret zasłania się po utracie fokusu i działa z klawiatury', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Nowa gra').click();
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
