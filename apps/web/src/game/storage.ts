import type { Session } from './session';

const KEY = 'przeciek:jedno-urzadzenie';
/** Zwiększ, gdy zmieni się kształt zapisu: stara partia zostanie wtedy pominięta. */
const VERSION = 5;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Zapis jest wygodą: gdy przeglądarka go blokuje, gra działa dalej bez niego. */
export function loadSession(store: () => Store = () => localStorage): Session | null {
  try {
    const saved = JSON.parse(store().getItem(KEY) ?? 'null');
    if (saved?.version !== VERSION || !saved.session?.state?.turns || !saved.session.step?.kind)
      return null;
    // Po odświeżeniu nie wiadomo, kto trzyma urządzenie, więc typy znów są zasłonięte.
    const { state, step } = saved.session as Session;
    return { state, step: step.kind === 'guess' ? { ...step, ready: false } : step };
  } catch {
    return null;
  }
}

export function saveSession(session: Session, store: () => Store = () => localStorage): void {
  try {
    store().setItem(KEY, JSON.stringify({ version: VERSION, session }));
  } catch {}
}
