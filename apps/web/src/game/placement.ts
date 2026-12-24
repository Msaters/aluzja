import type { Draft } from '@przeciek/engine';
import { useEffect, useState } from 'react';

/** Numer położony na tropie albo z niego zdjęty. */
export interface Pick {
  readonly slot: number;
  readonly value: number | null;
}

/** Nakłada ruchy na typ tak samo jak silnik: numer zajęty przez inny trop przenosi się na nowy. */
export const applyPicks = (draft: Draft, picks: readonly Pick[]): Draft =>
  picks.reduce<Draft>(
    (now, { slot, value }) =>
      now.map((d, i) => (i === slot ? value : value !== null && d === value ? null : d)),
    draft,
  );

/** Ruchy, których serwer jeszcze nie potwierdził. */
export const unconfirmed = (draft: Draft, picks: readonly Pick[]): readonly Pick[] =>
  picks.filter(({ slot, value }) => draft[slot] !== value);

/** Trop, który trafi pod następny wybrany numer: wskazany palcem albo pierwszy bez numeru. */
export function activeSlot(draft: Draft, held: number | null): number | null {
  if (held !== null) return held;
  const free = draft.indexOf(null);
  return free < 0 ? null : free;
}

/** Trop, z którego Backspace zdejmuje numer: ostatni przed tym, który czeka na numer. */
export function lastFilled(draft: Draft, active: number | null): number | null {
  const before = draft.slice(0, active ?? draft.length);
  const last = before.findLastIndex((n) => n !== null);
  return last < 0 ? null : last;
}

/** Po takim czasie bez odpowiedzi serwera pokazujemy znów to, co on pamięta. */
const PATIENCE_MS = 2500;

/**
 * Układanie tropów na numerach. Typ zapisuje serwer, ale ruch widać od razu, żeby kolejne
 * szybkie stuknięcie nie trafiło w poprzedni trop.
 */
export function usePlacement(saved: Draft, onPick: (slot: number, value: number | null) => void) {
  const [picks, setPicks] = useState<readonly Pick[]>([]);
  const [held, setHeld] = useState<number | null>(null);
  const key = saved.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` to treść typu, a tablica jest za każdym razem nowa
  useEffect(() => {
    setPicks((now) => (now.length > 0 ? unconfirmed(saved, now) : now));
  }, [key]);
  useEffect(() => {
    if (picks.length === 0) return;
    const timer = setTimeout(() => setPicks([]), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [picks]);

  const draft = applyPicks(saved, picks);
  const active = activeSlot(draft, held);
  const pick = (slot: number, value: number | null) => {
    setPicks([...picks.filter((p) => p.slot !== slot), { slot, value }]);
    onPick(slot, value);
  };
  return {
    draft,
    active,
    /** Bierze trop do ręki, żeby położyć go gdzie indziej. */
    take: (slot: number) => setHeld(slot),
    /** Kładzie trop na numerze z klawiatury. Zajęty numer zostaje tam, gdzie był. */
    type: (value: number) => {
      if (active === null || draft.includes(value)) return;
      setHeld(null);
      pick(active, value);
    },
    undo: () => {
      const slot = held !== null && draft[held] !== null ? held : lastFilled(draft, active);
      if (slot === null) return;
      setHeld(slot);
      pick(slot, null);
    },
    /** Kładzie trop na wolnym numerze, a z zajętego zdejmuje ten, który tam leży. */
    tap: (value: number) => {
      const lying = draft.indexOf(value);
      if (lying >= 0) {
        setHeld(lying);
        pick(lying, null);
      } else if (active !== null) {
        setHeld(null);
        pick(active, value);
      }
    },
  };
}
