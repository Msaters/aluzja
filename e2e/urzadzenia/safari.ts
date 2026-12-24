import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import type { Device } from './gracz.ts';

const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';
const simctl = (...args: string[]) => execFileSync('xcrun', ['simctl', ...args]).toString();

/** Prawdziwe Safari: na symulatorze iPhone'a albo na Macu. Steruje nim `safaridriver` od Apple. */
export async function safari(where: 'iphone' | 'mac', photos: string): Promise<Device> {
  const port = where === 'iphone' ? 4711 : 4712;
  const driver = spawn('safaridriver', ['--port', String(port)], { stdio: 'inherit' });

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(180_000),
    });
    const { value } = (await response.json()) as {
      value: T & { error?: string; message?: string };
    };
    if (!response.ok) throw new Error(`Safari: ${value?.error} ${value?.message}`);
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
  const { sessionId, capabilities } = await call<{ sessionId: string; capabilities: object }>(
    'POST',
    '/session',
    { capabilities: { alwaysMatch: { browserName: 'Safari', ...phone } } },
  );
  console.log('Safari:', JSON.stringify(capabilities));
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
    open: (url) => call('POST', `${session}/url`, { url }),
    count: async (xpath) => (await all(xpath)).length,
    text: async (xpath) => call('GET', `${await first(xpath)}/text`),
    attribute: async (xpath, name) => call('GET', `${await first(xpath)}/attribute/${name}`),
    click: async (xpath) => call('POST', `${await first(xpath)}/click`, {}),
    type: async (xpath, value) => {
      const field = await first(xpath);
      await call('POST', `${field}/click`, {});
      await call('POST', `${field}/clear`, {});
      await call('POST', `${field}/value`, { text: value });
    },
    run,
    photo: async (name) => {
      const path = `${photos}/${name}.png`;
      if (where === 'iphone') simctl('io', 'booted', 'screenshot', path);
      else
        writeFileSync(
          path,
          Buffer.from(await call<string>('GET', `${session}/screenshot`), 'base64'),
        );
    },
    ...(where === 'iphone'
      ? {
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
