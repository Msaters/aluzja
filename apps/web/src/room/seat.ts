import { parseRoomCode } from '@przeciek/protocol';

/** Miejsce gracza w pokoju. Token pozwala na nie wrócić. */
export interface Seat {
  readonly code: string;
  readonly token: string;
}

const SEAT = 'przeciek:miejsce';
const NAME = 'przeciek:imie';

/** Zapis jest wygodą: gdy przeglądarka go blokuje, gra działa dalej bez niego. */
function attempt<T>(action: () => T): T | null {
  try {
    return action();
  } catch {
    return null;
  }
}

const STORES = ['sessionStorage', 'localStorage'] as const;

function readSeat(store: (typeof STORES)[number]): Seat | null {
  const seat = attempt(() => JSON.parse(window[store].getItem(SEAT) ?? 'null'));
  return typeof seat?.code === 'string' && typeof seat.token === 'string' ? seat : null;
}

/** Najpierw karta, potem cała przeglądarka, więc dwie karty mogą być dwiema osobami. */
export const loadSeat = (): Seat | null => readSeat('sessionStorage') ?? readSeat('localStorage');

export function saveSeat(seat: Seat): void {
  for (const store of STORES) attempt(() => window[store].setItem(SEAT, JSON.stringify(seat)));
}

export function forgetSeat(code: string): void {
  for (const store of STORES)
    if (readSeat(store)?.code === code) attempt(() => window[store].removeItem(SEAT));
}

export const loadName = (): string => attempt(() => localStorage.getItem(NAME)) ?? '';
export const saveName = (name: string): void => {
  attempt(() => localStorage.setItem(NAME, name));
};

/** Zaproszenie to zwykły adres strony z kodem pokoju po znaku #. */
export const inviteLink = (code: string): string =>
  `${location.origin}${location.pathname}#${code}`;
export const invitedTo = (): string | null => parseRoomCode(location.hash.slice(1));
export const showInAddress = (code: string | null): void =>
  history.replaceState(null, '', code ? `#${code}` : location.pathname);
