import { expect, type Page, test } from '@playwright/test';

// Serwer nie zależy od rozmiaru ekranu, więc wystarczy jeden przebieg.
test.skip(({ isMobile }) => isMobile, 'wystarczy przeglądarka na komputerze');

interface Link {
  ws: WebSocket;
  received: { type: string }[];
  closeCode: number | null;
}
declare global {
  interface Window {
    link: Link;
  }
}

/** Łączy się z serwerem z wnętrza strony, tak jak zrobi to gra. */
async function connect(page: Page, code: string, hello: object) {
  await page.goto('/');
  await page.evaluate(
    ([code, hello]) => {
      const url = new URL(`/api/rooms/${code}/connect`, location.href);
      url.protocol = url.protocol.replace('http', 'ws');
      const link: Link = { ws: new WebSocket(url), received: [], closeCode: null };
      window.link = link;
      link.ws.onopen = () => link.ws.send(JSON.stringify(hello));
      link.ws.onmessage = ({ data }) => link.received.push(JSON.parse(data));
      link.ws.onclose = ({ code }) => {
        link.closeCode = code;
      };
    },
    [code, hello] as const,
  );
}

const last = (page: Page, type: string) =>
  page.evaluate((t) => window.link.received.findLast((m) => m.type === t), type);
const send = (page: Page, message: object) =>
  page.evaluate((m) => window.link.ws.send(JSON.stringify(m)), message);
const closeCode = (page: Page) => page.evaluate(() => window.link.closeCode);

test('dwie przeglądarki spotykają się w pokoju, a zerwane połączenie wraca z tokenem', async ({
  browser,
  request,
}) => {
  const response = await request.post('/api/rooms');
  expect(response.status()).toBe(201);
  const { code } = await response.json();
  // Osobne konteksty to osobne urządzenia.
  const [ola, jan] = [await browser.newPage(), await browser.newPage()];
  await connect(ola, code, { type: 'join', name: 'Ola' });
  await expect.poll(() => last(ola, 'view')).toBeDefined();
  await connect(jan, code, { type: 'join', name: 'Jan' });
  const olaSees = (connected: boolean) =>
    expect
      .poll(() => last(ola, 'view'))
      .toMatchObject({ view: { players: [{ name: 'Ola' }, { name: 'Jan', connected }] } });
  await olaSees(true);

  const token = await jan.evaluate(
    () => (window.link.received.find((m) => m.type === 'joined') as { token?: string }).token,
  );
  await jan.evaluate(() => window.link.ws.close());
  await olaSees(false);
  await expect.poll(() => closeCode(jan)).not.toBeNull();

  await connect(jan, code, { type: 'resume', token });
  await olaSees(true);

  await send(ola, { type: 'setMode', mode: 'live' });
  await send(ola, { type: 'start' });
  await expect.poll(() => last(jan, 'view')).toMatchObject({ view: { phase: 'live', round: 1 } });
});

test('zły kod zamyka połączenie z podaniem powodu', async ({ page }) => {
  await connect(page, 'CDF347', { type: 'join', name: 'Ola' });
  await expect.poll(() => closeCode(page)).toBe(4004);
});
