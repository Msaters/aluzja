import { useSyncExternalStore } from 'react';

/** Zdarzenie Chrome i Edge. Safari i Firefox instalują tylko ze swojego menu. */
export interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
}

declare global {
  interface Navigator {
    /** Chrome i Edge na komputerze od wersji 158. Okienko pojawia się od razu po kliknięciu. */
    install?: () => Promise<unknown>;
  }
}

export interface Install {
  /** Gra działa już we własnym oknie albo właśnie została zainstalowana. */
  readonly installed: boolean;
  readonly prompt: InstallPrompt | null;
}

/** Człowiek nie zamknie okienka tak szybko, więc to przeglądarka go nie pokazała. */
const REFUSED_MS = 300;

const isApp = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true);

let install: Install = { installed: isApp(), prompt: null };
const listeners = new Set<() => void>();
function update(next: Install): void {
  install = next;
  for (const notify of listeners) notify();
}

// Przeglądarka zgłasza gotowość tylko raz, często zanim pojawi się ekran startowy.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  update({ installed: false, prompt: e as InstallPrompt });
});
window.addEventListener('appinstalled', () => update({ installed: true, prompt: null }));

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export const useInstall = (): Install => useSyncExternalStore(subscribe, () => install);

let asking = false;

async function ask(): Promise<boolean> {
  const { prompt } = install;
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
    update({ installed: true, prompt: null });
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

/** Gdy instalacja nie jest możliwa, gra działa dalej jako zwykła strona. */
export function prepareOffline(): void {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
