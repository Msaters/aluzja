import { DEFAULT_RULES } from '@przeciek/engine';
import { expect, it } from 'vitest';
import { drawRoomCode, parseRoomCode } from '../src';
import { MAX_MESSAGE_LENGTH, parseClientMessage, parseRatings } from '../src/schema';

const parse = (message: unknown) => parseClientMessage(JSON.stringify(message));

it('wylosowany kod ma 6 znaków, które trudno pomylić, i przechodzi sprawdzenie', () => {
  for (let i = 0; i < 2000; i++) {
    const code = drawRoomCode(Math.random);
    expect(code).toMatch(/^[^AEIOU01LSZ6B]{6}$/);
    expect(parseRoomCode(code)).toBe(code);
  }
  expect(parseRoomCode(drawRoomCode(() => 0.999999))).not.toBeNull();
});

it('kod można wpisać małymi literami, z odstępem lub myślnikiem', () => {
  expect(parseRoomCode(' cdf-347 ')).toBe('CDF347');
  for (const wrong of ['', 'CDF34', 'CDF3477', 'CDF34O', '../etc', 'ĄDF347'])
    expect(parseRoomCode(wrong)).toBeNull();
});

it('przepuszcza poprawne komunikaty', () => {
  for (const message of [
    { type: 'join', name: 'Ola' },
    { type: 'resume', token: 'abc' },
    { type: 'select', target: 'morning', slot: 0, value: null },
    { type: 'setRules', rules: { ...DEFAULT_RULES, scoring: 'marks', leaks: 3 } },
    { type: 'mark', target: 'evening', field: 'rival', value: 'hit' },
    { type: 'setTeamName', name: 'Nocne Marki' },
    { type: 'start' },
  ])
    expect(parse(message)).toEqual(message);
});

it('usuwa pola, których gracz nie może ustawić', () => {
  expect(parse({ type: 'start', id: 'ktoś-inny' })).toEqual({ type: 'start' });
});

it('odrzuca śmieci i akcje zarezerwowane dla serwera', () => {
  for (const data of ['', 'nie-json', 'null', '[]', '1', '{}', '{"type":"__proto__"}'])
    expect(parseClientMessage(data)).toBeNull();
  for (const message of [
    { type: 'timeout' },
    { type: 'setConnected', connected: false },
    { type: 'replaceInformer', team: 'morning' },
    { type: 'join' },
    { type: 'join', name: 'x'.repeat(201) },
    { type: 'select', target: 'obie', slot: 0, value: 1 },
    { type: 'submitClues', clues: ['a', 'b', 'c', 'd'] },
    { type: 'submitClues', clues: ['a', 'b', { toString: 'c' }] },
  ])
    expect(parse(message)).toBeNull();
  expect(parse({ type: 'start', extra: 'x'.repeat(MAX_MESSAGE_LENGTH) })).toBeNull();
});

it('strona otwarta przed wprowadzeniem paczek dalej może zmieniać zasady', () => {
  const { packs, ...older } = DEFAULT_RULES;
  expect(parse({ type: 'setRules', rules: older })).toEqual({
    type: 'setRules',
    rules: { ...older, packs },
  });
  expect(parse({ type: 'setRules', rules: { ...older, packs: ['nieznana'] } })).toBeNull();
  // Strona otwarta przed usunięciem motywów wysyła jeszcze to pole, a serwer je pomija.
  expect(parse({ type: 'setRules', rules: { ...older, packs, theme: 'cynk' } })).toEqual({
    type: 'setRules',
    rules: { ...older, packs },
  });
});

it('przyjmuje najwyżej osiem ocen naraz', () => {
  const votes = (n: number) => Array.from({ length: n }, (_, i) => ({ word: `w${i}`, good: true }));
  const read = (count: number) => parseRatings(JSON.stringify({ votes: votes(count) }));
  expect(read(8)).toEqual({ votes: votes(8) });
  expect(read(0)).toBeNull();
  expect(read(9)).toBeNull();
  expect(parseRatings('{"votes":[{"word":"zegar","good":"tak"}]}')).toBeNull();
});
