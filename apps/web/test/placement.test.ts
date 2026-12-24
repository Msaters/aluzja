import type { Draft } from '@przeciek/engine';
import { expect, it } from 'vitest';
import { activeSlot, applyPicks, lastFilled, unconfirmed } from '../src/game/placement';

const empty: Draft = [null, null, null];

it('kładzie trop na numerze, a zajęty numer przenosi na nowy trop', () => {
  expect(applyPicks(empty, [{ slot: 1, value: 4 }])).toEqual([null, 4, null]);
  expect(applyPicks([4, 2, null], [{ slot: 2, value: 4 }])).toEqual([null, 2, 4]);
});

it('zdejmuje trop i nie rusza pozostałych', () => {
  expect(applyPicks([4, 2, null], [{ slot: 0, value: null }])).toEqual([null, 2, null]);
});

it('szybkie stuknięcia składają się po kolei', () => {
  const picks = [
    { slot: 0, value: 3 },
    { slot: 1, value: 1 },
    { slot: 2, value: 2 },
  ];
  expect(applyPicks(empty, picks)).toEqual([3, 1, 2]);
});

it('czeka tylko na ruchy, których serwer jeszcze nie zapisał', () => {
  const picks = [
    { slot: 0, value: 3 },
    { slot: 1, value: 1 },
  ];
  expect(unconfirmed([3, null, null], picks)).toEqual([{ slot: 1, value: 1 }]);
  expect(unconfirmed([3, 1, null], picks)).toEqual([]);
});

it('następny jest pierwszy trop bez numeru, chyba że ktoś trzyma inny', () => {
  expect(activeSlot(empty, null)).toBe(0);
  expect(activeSlot([1, null, 3], null)).toBe(1);
  expect(activeSlot([1, null, 3], 2)).toBe(2);
  expect(activeSlot([1, 2, 3], null)).toBeNull();
});

it('Backspace cofa ostatni numer przed tropem, który czeka', () => {
  expect(lastFilled(empty, 0)).toBeNull();
  expect(lastFilled([2, 4, null], 2)).toBe(1);
  expect(lastFilled([2, 4, 1], null)).toBe(2);
});
