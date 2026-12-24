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

test('cała partia na jednym telefonie', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await button(page, 'Nowa gra').click();

  const morning = await handOver(page, 'Podchodzi Redakcja Poranna');
  const evening = await handOver(page, 'Podchodzi Redakcja Wieczorna');
  expect(new Set([...words(morning), ...words(evening)]).size).toBe(8);

  // Runda 1: informator widzi cyfrę i swój temat, a zły typ sam daje wpadkę.
  const code = await handOver(page, 'Podchodzi informator Porannej');
  expect(code).toHaveLength(3);
  for (const row of code) expect(morning).toContain(row);
  await handOver(page, 'Podchodzi informator Wieczornej');

  await expect(page.getByText('Runda 1')).toBeVisible();
  for (const word of [...words(morning), ...words(evening)])
    await expect(page.getByText(word, { exact: true })).toHaveCount(0);
  await noSidewaysScroll(page);

  await button(page, 'Zaznacz typy').click();
  const [a, b, c] = digits(code);
  for (const [i, n] of [b, a, c].entries())
    await button(page, `Typuje Poranna, Trop ${i + 1}: ${n}`).click();
  await noSidewaysScroll(page);
  await button(page, 'Wróć do stołu').click();
  await button(page, 'Odsłoń układy').click();
  await expect(page.getByText(digits(code).join('-'), { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Wpadka Porannej/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: /^Przeciek/ })).toHaveCount(0);
  await button(page, 'Następna runda').click();

  // Runda 2: odświeżenie strony nie gubi partii ani nie odsłania sekretu.
  await handOver(page, 'Podchodzi informator Porannej');
  await page.reload();
  await button(page, 'Wróć do partii').click();
  await handOver(page, 'Podchodzi informator Wieczornej');
  await button(page, 'Tematy').first().click();
  expect(await peekSecret(page)).toEqual(morning);
  await button(page, 'Wróć do stołu').click();
  await button(page, 'Odsłoń układy').click();
  await page.getByRole('button', { name: /^Przeciek dla Porannej/ }).click();
  await button(page, 'Następna runda').click();

  // Runda 3: drugi przeciek kończy partię.
  await handOver(page, 'Podchodzi informator Porannej');
  await handOver(page, 'Podchodzi informator Wieczornej');
  await button(page, 'Odsłoń układy').click();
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

test('sekret zasłania się po utracie fokusu i działa z klawiatury', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Nowa gra').click();
  const hold = page.getByRole('button', { name: 'Przytrzymaj, żeby zobaczyć' });
  await hold.focus();
  await page.keyboard.down('Space');
  await expect(page.getByRole('listitem')).toHaveCount(4);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await page.keyboard.up('Space');
  await expect(button(page, 'Zasłoń i przekaż dalej')).toBeEnabled();
});
