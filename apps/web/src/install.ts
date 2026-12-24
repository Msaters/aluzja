import { useSyncExternalStore } from 'react';

/** Zdarzenie Chrome i Edge. Safari i Firefox instalują tylko ze swojego menu. */
export interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
}

export interface Install {
  /** Gra działa już we własnym oknie albo właśnie została zainstalowana. */
  readonly installed: boolean;
  readonly prompt: InstallPrompt | null;
}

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

/** Gdy instalacja nie jest możliwa, gra działa dalej jako zwykła strona. */
export function prepareOffline(): void {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
