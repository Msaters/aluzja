import { AxeBuilder } from '@axe-core/playwright';
import {
  type Browser,
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  type WebSocketRoute,
} from '@playwright/test';

export const button = (page: Page | Locator, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
/** Ikona w rogu ekranu gry, która najpierw pyta. */
export async function askThen(page: Page, icon: string, yes: string): Promise<void> {
  await button(page, icon).click();
  await button(page.getByRole('dialog'), yes).click();
}
/** Zamyka poprzednie układy, czy rozwinęły się pod przyciskiem, czy w oknie. */
export async function closeHistory(page: Page): Promise<void> {
  const window = page.getByRole('dialog', { name: 'Poprzednie układy' });
  if (await window.isVisible()) await button(window, 'Zamknij').click();
  else await page.locator('summary').click();
  // Zamknięte okno jest jeszcze przez chwilę w dokumencie, razem z drugim takim samym napisem.
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.getByRole('cell')).toHaveCount(0);
}
export const title = (page: Page) => page.getByRole('heading', { level: 1 });
export const lost = (page: Page) => page.getByText('Brak połączenia. Próbujemy ponownie.');

/** Ekran mieści się na szerokość i przechodzi automatyczną kontrolę dostępności, w tym kontrastu. */
export async function checkScreen(page: Page): Promise<void> {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

export interface Phone {
  page: Page;
  errors: string[];
  /** Zrywa połączenie i nie pozwala go odnowić aż do `online`. */
  offline: () => Promise<void>;
  online: () => void;
}

const open: BrowserContext[] = [];
/** Po każdym teście, żeby raport błędu nie pokazywał strony z poprzedniej partii. */
export async function closePhones(): Promise<void> {
  await Promise.all(open.splice(0).map((context) => context.close()));
}

/** Osobny kontekst przeglądarki to osobne urządzenie. `delay` opóźnia odpowiedzi serwera. */
export async function phone(browser: Browser, delay = 0): Promise<Phone> {
  const context = await browser.newContext();
  open.push(context);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let current: WebSocketRoute | undefined;
  let down = false;
  await page.routeWebSocket(/\/connect$/, (ws) => {
    if (down) return void ws.close({ code: 1013 });
    current = ws;
    const server = ws.connectToServer();
    if (delay) server.onMessage((message) => setTimeout(() => ws.send(message), delay));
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

export async function createRoom(page: Page, name: string): Promise<string> {
  await page.goto('/');
  await button(page, 'Gra na kilku urządzeniach').click();
  await page.getByLabel('Twoje imię').fill(name);
  await button(page, 'Załóż pokój').click();
  await expect(title(page)).toHaveText('Pokój');
  return page.url();
}

export async function joinByLink(page: Page, link: string, name: string): Promise<void> {
  await page.goto(link);
  await page.getByLabel('Twoje imię').fill(name);
  await button(page, 'Dołącz').click();
}

/** Zapisuje na stronie wysokość każdego zagranego tonu, bo test nie słyszy głośnika. */
export async function listen(page: Page): Promise<void> {
  const record = () => {
    const heard: number[] = [];
    Object.assign(window, { heard });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      heard.push(Math.round(this.frequency.value));
      start.call(this, when);
    };
  };
  await page.addInitScript(record);
  await page.evaluate(record);
}
/** Składowe muśnięcia przy najechaniu. Pada przed każdym kliknięciem, więc zwykle się go pomija. */
export const HOVER = [659, 1319];
const listened = (page: Page) =>
  page.evaluate(() => (window as unknown as { heard: number[] }).heard.splice(0));
export const heardWithHover = listened;
export const heard = async (page: Page) =>
  (await listened(page)).filter((hz) => !HOVER.includes(hz));
