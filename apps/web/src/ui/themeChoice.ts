import { DEFAULT_RULES, THEMES, type Theme } from '@przeciek/engine';

/**
 * Motyw z opcji strony, zapisany na urządzeniu. Trafia do nowej partii na tym urządzeniu i do
 * pokoju, którego gospodarzem jest ta osoba.
 */
const KEY = 'przeciek:motyw';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadTheme(store: () => Store = () => localStorage): Theme {
  try {
    const saved = store().getItem(KEY);
    return THEMES.find((theme) => theme === saved) ?? DEFAULT_RULES.theme;
  } catch {
    return DEFAULT_RULES.theme;
  }
}

/** Zapis jest wygodą: gdy przeglądarka go blokuje, gra mówi zwykłymi słowami. */
export function saveTheme(theme: Theme, store: () => Store = () => localStorage): void {
  try {
    store().setItem(KEY, theme);
  } catch {}
}
