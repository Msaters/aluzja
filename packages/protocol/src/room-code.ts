/**
 * Bez samogłosek, żeby nie układały się słowa, i bez par łatwych do pomylenia:
 * 0/O, 1/I/L, 2/Z, 5/S, 6/G, 8/B.
 */
const ALPHABET = 'CDFGHJKMNPQRTVWXY2345789';
export const ROOM_CODE_LENGTH = 6;

/** `random` zwraca liczbę z przedziału [0, 1). */
export const drawRoomCode = (random: () => number): string =>
  Array.from(
    { length: ROOM_CODE_LENGTH },
    () => ALPHABET[Math.floor(random() * ALPHABET.length)],
  ).join('');

/** Przyjmuje kod przepisany przez człowieka: małe litery, odstępy i myślniki. */
export function parseRoomCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  return code.length === ROOM_CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c))
    ? code
    : null;
}
