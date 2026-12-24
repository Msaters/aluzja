import { useSyncExternalStore } from 'react';

/** Zdarzenie Chrome i Edge. Safari i Firefox instalują tylko ze swojego menu. */
export interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
}

declare global {
  interface Navigator {
    /** Chrome i Edge na komputerze od wersji 158. Brave to wyłącza i zostaje mu zdarzenie. */
    install?: () => Promise<unknown>;
    /** Chrome i Edge od wersji 140 oraz Android. Zwraca grę podaną w `manifest.webmanifest`. */
    getInstalledRelatedApps?: () => Promise<readonly unknown[]>;
  }
}

export interface Install {
  /** `app`: gra działa we własnym oknie. `installed`: w karcie, ale okno gry też jest. */
  readonly state: 'app' | 'installed' | 'none';
  readonly prompt: InstallPrompt | null;
}

/** Przeglądarka zgłasza gotowość chwilę po wczytaniu strony, a ktoś może kliknąć wcześniej. */
const PROMPT_WAIT_MS = 2000;

/** Człowiek nie zamknie okienka tak szybko, więc to przeglądarka go nie pokazała. */
const REFUSED_MS = 300;

const isApp = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true);

/** Zainstalowana gra przejmuje ten link i otwiera się we własnym oknie. */
export const OPEN_APP = '/?aplikacja';

/** Przeglądarka otworzyła ten link w karcie, więc trzeba powiedzieć, gdzie szukać ikony. */
export const missedApp = location.pathname + location.search === OPEN_APP && !isApp();
if (location.search) history.replaceState(null, '', location.pathname + location.hash);

let install: Install = {
  state: isApp() ? 'app' : missedApp ? 'installed' : 'none',
  prompt: null,
};
const listeners = new Set<() => void>();
function update(next: Install): void {
  install = next;
  for (const notify of listeners) notify();
}

// Przeglądarka zgłasza gotowość tylko raz, często zanim pojawi się ekran startowy.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  update({ state: 'none', prompt: e as InstallPrompt });
});
window.addEventListener('appinstalled', () => update({ state: 'installed', prompt: null }));
navigator
  .getInstalledRelatedApps?.()
  .then((apps) => {
    if (apps.length > 0 && install.state === 'none') update({ state: 'installed', prompt: null });
  })
  .catch(() => undefined);

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export const useInstall = (): Install => useSyncExternalStore(subscribe, () => install);

let asking = false;

function promptSoon(): Promise<InstallPrompt | null> {
  if (install.prompt || !waitsForPrompt()) return Promise.resolve(install.prompt);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      listeners.delete(done);
      resolve(install.prompt);
    };
    const timer = setTimeout(done, PROMPT_WAIT_MS);
    listeners.add(done);
  });
}

async function ask(): Promise<boolean> {
  const prompt = await promptSoon();
  if (prompt) {
    // Zdarzenie działa tylko raz. Po odmowie przeglądarka zgłasza gotowość na nowo.
    update({ ...install, prompt: null });
    await prompt.prompt();
    return true;
  }
  if (!navigator.install) return false;
  const start = performance.now();
  try {
    await navigator.install();
    update({ state: 'installed', prompt: null });
    return true;
  } catch (e) {
    const closed = e instanceof DOMException && e.name === 'AbortError';
    return closed && performance.now() - start > REFUSED_MS;
  }
}

/** Otwiera okienko instalacji. `false`, gdy się nie da i zostaje tylko menu przeglądarki. */
export async function askToInstall(): Promise<boolean> {
  if (asking) return true;
  asking = true;
  try {
    return await ask();
  } catch {
    return false;
  } finally {
    asking = false;
  }
}

/** Przeglądarka sama powie, kiedy pozwala na instalację, zwykle po pół minuty na stronie. */
export const waitsForPrompt = () => 'onbeforeinstallprompt' in window && !navigator.install;

/** Każda przeglądarka instaluje inaczej, więc instrukcja dotyczy tylko tej otwartej. */
export type Browser = 'ios' | 'android' | 'firefox' | 'brave' | 'edge' | 'chrome' | 'safari';

export function currentBrowser(): Browser {
  const agent = navigator.userAgent;
  const has = (name: string) => agent.includes(name);
  // iPad podaje się za Maca, ale Mac nie ma ekranu dotykowego.
  if (/iPhone|iPad/.test(agent) || (has('Macintosh') && navigator.maxTouchPoints > 1)) return 'ios';
  if (has('Android')) return 'android';
  if (has('Firefox')) return 'firefox';
  if ('brave' in navigator) return 'brave';
  if (has('Edg/')) return 'edge';
  return has('Chrome') ? 'chrome' : 'safari';
}

/** Na Androidzie i w Brave link do zainstalowanej gry zostaje w karcie, więc mówimy o ikonie. */
export const opensApp = () => !['android', 'brave'].includes(currentBrowser());

/** Gdy instalacja nie jest możliwa, gra działa dalej jako zwykła strona. */
export function prepareOffline(): void {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
