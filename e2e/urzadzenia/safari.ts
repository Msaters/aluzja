import { execFile, execFileSync, spawn } from 'node:child_process';
import { request } from 'node:http';
import { json } from 'node:stream/consumers';
import type { Device } from './gracz.ts';

const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';
const simctl = (...args: string[]) => execFileSync('xcrun', ['simctl', ...args]).toString();

/** Prawdziwe Safari: na symulatorze iPhone'a albo na Macu. Steruje nim `safaridriver` od Apple. */
export async function safari(where: 'iphone' | 'mac', photos: string): Promise<Device> {
  const port = where === 'iphone' ? 4711 : 4712;
  const driver = spawn('safaridriver', ['--port', String(port)], { stdio: 'inherit' });

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const start = Date.now();
    const what = path.split('/').slice(3).join('/');
    const { ok, value } = await new Promise<{
      ok: boolean;
      value: T & { error?: string; message?: string };
    }>((resolve, reject) => {
      // Osobne połączenie na każde polecenie, bo sterownik sam zamyka bezczynne.
      const asked = request(
        { port, path, method, agent: false, timeout: path === '/session' ? 180_000 : 45_000 },
        async (response) => {
          try {
            const { value } = (await json(response)) as {
              value: T & { error?: string; message?: string };
            };
            resolve({ ok: response.statusCode === 200, value });
          } catch (error) {
            reject(error);
          }
        },
      );
      asked.on('timeout', () => asked.destroy(new Error('brak odpowiedzi')));
      asked.on('error', (error) => reject(new Error(`Safari: ${what || path} ${error}`)));
      asked.end(body === undefined ? undefined : JSON.stringify(body));
    });
    const seconds = Math.round((Date.now() - start) / 1000);
    if (seconds > 5) console.log(`${where}: ${seconds} s czekania na ${what || path}`);
    if (!ok) throw new Error(`Safari: ${value?.error} ${value?.message}`);
    return value;
  }
  // Zaraz po starcie symulatora Mac jest zajęty i sterownik wstaje dopiero po chwili.
  for (let tries = 90; ; tries--) {
    try {
      await call('GET', '/status');
      break;
    } catch (error) {
      if (tries === 0) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  const phone =
    where === 'iphone'
      ? { platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceType': 'iPhone' }
      : {};
  const capabilities = { alwaysMatch: { browserName: 'Safari', ...phone } };
  let opened: { sessionId: string; capabilities: object } | undefined;
  // Symulator potrafi nie zdążyć za pierwszym razem, a Safari na nim musi już działać.
  for (let tries = 3; !opened; tries--) {
    if (where === 'iphone') {
      console.log(simctl('launch', 'booted', 'com.apple.mobilesafari').trim());
      await new Promise((resolve) => setTimeout(resolve, 15_000));
    }
    try {
      opened = await call('POST', '/session', { capabilities });
    } catch (error) {
      console.log(`${where}: ${error}`);
      if (where === 'iphone') simctl('io', 'booted', 'screenshot', `${photos}/0-blad-${tries}.png`);
      if (tries === 1) throw error;
    }
  }
  const { sessionId } = opened;
  console.log('Safari:', JSON.stringify(opened.capabilities));
  const session = `/session/${sessionId}`;
  const run = <T>(script: string, args: unknown[] = []) =>
    call<T>('POST', `${session}/execute/sync`, { script, args });
  const all = (xpath: string) =>
    call<Record<string, string>[]>('POST', `${session}/elements`, { using: 'xpath', value: xpath });
  const first = async (xpath: string) => {
    const id = (await all(xpath))[0]?.[ELEMENT];
    if (!id) throw new Error(`brak na ekranie: ${xpath}`);
    return `${session}/element/${id}`;
  };

  return {
    open: async (url) => {
      await call('POST', `${session}/url`, { url });
      // Pierwsze dotknięcie zamyka podpowiedzi samego Safari, które zasłaniają stronę.
      if (where === 'iphone')
        await call('POST', `${await first('//h1')}/click`, {}).catch(() => {});
    },
    count: async (xpath) => (await all(xpath)).length,
    text: async (xpath) => call('GET', `${await first(xpath)}/text`),
    attribute: async (xpath, name) => call('GET', `${await first(xpath)}/attribute/${name}`),
    click: async (xpath) => call('POST', `${await first(xpath)}/click`, {}),
    type: async (xpath, value) => {
      const field = await first(xpath);
      try {
        await call('POST', `${field}/click`, {});
        await call('POST', `${field}/clear`, {});
        await call('POST', `${field}/value`, { text: value });
      } catch (error) {
        // Gdy zawodzi klawiatura symulatora, partia toczy się dalej, a w logu zostaje ślad.
        console.log(`${where}: pisanie bez klawiatury, ${error}`);
        await run(
          `const [field, value] = arguments;
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, value);
          field.dispatchEvent(new Event('input', { bubbles: true }));`,
          [{ [ELEMENT]: field.split('/').at(-1) }, value],
        );
      }
    },
    run,
    photo: async (name) => {
      const path = `${photos}/${name}.png`;
      // Zdjęcie całego ekranu, bo to, które robi sterownik, na Macu gubi treść strony.
      if (where === 'iphone') simctl('io', 'booted', 'screenshot', path);
      else execFileSync('screencapture', ['-x', path]);
    },
    ...(where === 'iphone'
      ? {
          hold: async (name: string, photo: string) => {
            const button = await first(`//button[normalize-space(.)="${name}"]`);
            const origin = { [ELEMENT]: button.split('/').at(-1) };
            // Sterownik odpowiada dopiero po puszczeniu, więc zdjęcie robi się obok.
            setTimeout(
              () =>
                execFile('xcrun', [
                  'simctl',
                  'io',
                  'booted',
                  'screenshot',
                  `${photos}/${photo}.png`,
                ]),
              1_500,
            );
            await call('POST', `${session}/actions`, {
              actions: [
                {
                  type: 'pointer',
                  id: 'palec',
                  parameters: { pointerType: 'touch' },
                  actions: [
                    { type: 'pointerMove', duration: 0, x: 0, y: 0, origin },
                    { type: 'pointerDown', button: 0 },
                    { type: 'pause', duration: 3_000 },
                    { type: 'pointerUp', button: 0 },
                  ],
                },
              ],
            });
          },
          putAway: async (ms: number) => {
            simctl('launch', 'booted', 'com.apple.Preferences');
            await new Promise((resolve) => setTimeout(resolve, ms));
            simctl('launch', 'booted', 'com.apple.mobilesafari');
            await new Promise((resolve) => setTimeout(resolve, 1_000));
          },
        }
      : {}),
    close: async () => {
      await call('DELETE', session).catch(() => {});
      driver.kill();
    },
  };
}
