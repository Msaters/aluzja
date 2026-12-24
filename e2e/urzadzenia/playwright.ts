import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { _android, type BrowserContext, chromium, firefox, type Page } from '@playwright/test';
import type { Device } from './gracz.ts';

function fromPage(page: Page, photos: string, close: () => Promise<void>): Device {
  const at = (xpath: string) => page.locator(`xpath=${xpath}`).first();
  return {
    open: async (url) => {
      await page.goto(url);
    },
    count: (xpath) => page.locator(`xpath=${xpath}`).count(),
    text: (xpath) => at(xpath).innerText({ timeout: 5_000 }),
    attribute: (xpath, name) => at(xpath).getAttribute(name, { timeout: 5_000 }),
    click: (xpath) => at(xpath).click({ timeout: 5_000 }),
    type: (xpath, value) => at(xpath).fill(value, { timeout: 5_000 }),
    run: <T>(script: string) => page.evaluate<T>(`(() => { ${script} })()`),
    photo: async (name) => {
      await page.screenshot({ path: `${photos}/${name}.png` });
    },
    close,
  };
}

/** Zwykła przeglądarka na komputerze: Chrome, Edge albo Firefox. */
export async function desktop(kind: string, photos: string): Promise<Device> {
  const browser = await (kind === 'firefox'
    ? firefox.launch()
    : chromium.launch(kind === 'edge' ? { channel: 'msedge' } : {}));
  return fromPage(await browser.newPage(), photos, () => browser.close());
}

const adb = (...args: string[]) => execFileSync('adb', args, { maxBuffer: 1 << 26 });

/** Środek elementu z takim tekstem na ekranie telefonu. Podaje go sam Android. */
function onScreen(text: string): [string, string] | undefined {
  adb('shell', 'rm', '-f', '/sdcard/ekran.xml');
  console.log(adb('shell', 'uiautomator', 'dump', '/sdcard/ekran.xml').toString().trim());
  const [, x1, y1, x2, y2] = (
    adb('shell', 'cat', '/sdcard/ekran.xml', '||', 'true')
      .toString()
      .match(new RegExp(`text="${text}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`)) ?? []
  ).map(Number);
  if (x1 === undefined || y1 === undefined || !x2 || !y2) return;
  return [String((x1 + x2) >> 1), String((y1 + y2) >> 1)];
}

/** Chrome na podłączonym telefonie albo emulatorze z Androidem. */
export async function android(photos: string): Promise<Device> {
  const [phone] = await _android.devices();
  if (!phone) throw new Error('Nie ma podłączonego Androida');
  const context: BrowserContext = await phone.launchBrowser({ hasTouch: true });
  const page = context.pages()[0] ?? (await context.newPage());
  const app = adb('shell', 'dumpsys', 'activity', 'activities')
    .toString()
    .match(/com\.android\.chrome\/[\w.]+/)?.[0];
  return {
    ...fromPage(page, photos, () => phone.close()),
    open: async (url) => {
      await page.goto(url);
      // Chrome bywa po starcie na liście kart. Strona wtedy działa, ale nie widać jej na ekranie.
      const card = onScreen('New tab') && onScreen('Przeciek');
      if (card) adb('shell', 'input', 'tap', ...card);
    },
    // Dotyk i pisanie przez Androida pokazują też klawiaturę ekranową.
    type: async (xpath, value) => {
      const field = page.locator(`xpath=${xpath}`).first();
      await field.tap({ timeout: 5_000 });
      await field.fill('');
      await page.keyboard.type(value, { delay: 20 });
    },
    click: (xpath) => page.locator(`xpath=${xpath}`).first().tap({ timeout: 5_000 }),
    photo: async (name) =>
      writeFileSync(`${photos}/${name}.png`, adb('exec-out', 'screencap', '-p')),
    hold: async (name, photo) => {
      // Zaraz po zmianie strony Android potrafi jeszcze nie znać nowych przycisków.
      let place = onScreen(name);
      for (let tries = 5; !place && tries > 0; tries--) {
        await new Promise((resolve) => setTimeout(resolve, 1_000));
        place = onScreen(name);
      }
      const [x, y] = place ?? [];
      if (!x || !y) {
        writeFileSync(`${photos}/0-blad.png`, adb('exec-out', 'screencap', '-p'));
        const texts = adb('shell', 'cat', '/sdcard/ekran.xml', '||', 'true')
          .toString()
          .match(/text="[^"]+"/g);
        throw new Error(`Android nie widzi przycisku „${name}”, tylko: ${texts?.join(', ')}`);
      }
      const finger = spawn('adb', ['shell', 'input', 'swipe', x, y, x, y, '3000']);
      const released = new Promise((resolve) => finger.on('close', resolve));
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      writeFileSync(`${photos}/${photo}.png`, adb('exec-out', 'screencap', '-p'));
      await released;
    },
    putAway: async (ms) => {
      adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
      await new Promise((resolve) => setTimeout(resolve, ms));
      adb(
        'shell',
        'am',
        'start',
        '-n',
        app ?? 'com.android.chrome/com.google.android.apps.chrome.Main',
      );
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    },
  };
}
