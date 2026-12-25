import { useSyncExternalStore } from 'react';

/** Wygląd gry. Każdy wybiera go dla swojego ekranu, więc serwer nic o nim nie wie. */
export const STYLES = ['skupienie', 'stol'] as const;
export const MODES = ['system', 'light', 'dark'] as const;
export const CHATS = ['full', 'small'] as const;
export type Style = (typeof STYLES)[number];
export type Mode = (typeof MODES)[number];
export type ChatSize = (typeof CHATS)[number];
export interface Look {
  readonly style: Style;
  readonly mode: Mode;
  /** Czat w grze przez internet. Mały jest dla tych, którzy rozmawiają gdzie indziej. */
  readonly chat: ChatSize;
}

/** Ten sam klucz czyta skrypt w `index.html`, żeby strona nie mignęła innym kolorem. */
const KEY = 'przeciek:wyglad';
const DEFAULT: Look = { style: 'skupienie', mode: 'system', chat: 'full' };

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Zapis jest wygodą: gdy przeglądarka go blokuje, zostaje wygląd domyślny. */
export function loadLook(store: () => Store = () => localStorage): Look {
  try {
    const saved = JSON.parse(store().getItem(KEY) ?? '{}');
    return {
      style: STYLES.includes(saved?.style) ? saved.style : DEFAULT.style,
      mode: MODES.includes(saved?.mode) ? saved.mode : DEFAULT.mode,
      chat: CHATS.includes(saved?.chat) ? saved.chat : DEFAULT.chat,
    };
  } catch {
    return DEFAULT;
  }
}

let look = DEFAULT;
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};
const prefersDark = () => matchMedia('(prefers-color-scheme: dark)');

function apply(): void {
  const page = document.documentElement;
  const dark = look.mode === 'dark' || (look.mode === 'system' && prefersDark().matches);
  page.dataset.style = look.style;
  page.dataset.mode = dark ? 'dark' : 'light';
  // Pasek przeglądarki ma kolor tła strony.
  const ground = getComputedStyle(page).getPropertyValue('--ground').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground);
}

/** Wczytuje zapisany wygląd i pilnuje zmiany motywu w systemie. Raz, przed narysowaniem gry. */
export function startLook(): void {
  look = loadLook();
  apply();
  prefersDark().addEventListener('change', () => {
    apply();
    notify();
  });
}

export function changeLook(patch: Partial<Look>, store: () => Store = () => localStorage): void {
  look = { ...look, ...patch };
  apply();
  try {
    store().setItem(KEY, JSON.stringify(look));
  } catch {}
  notify();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const currentLook = (): Look => look;
export const useLook = (): Look => useSyncExternalStore(subscribe, () => look);

/** Czy ekran jest teraz ciemny, także wtedy, gdy decyduje o tym system. */
export const useDark = (): boolean =>
  useSyncExternalStore(subscribe, () => document.documentElement.dataset.mode === 'dark');
