import { expect, it } from 'vitest';
import { type Action, speakerOf } from '../src';
import { context, errorOf, lobby, play } from './helpers';

const ctx = context(3);
const add = (name: string, team: 'morning' | 'evening' = 'morning', id = 'a'): Action => ({
  type: 'addGuest',
  id,
  team,
  name,
});
const live: Action = { type: 'setMode', id: 'a', mode: 'live' };
const names = (s: { players: readonly { name: string }[] }) => s.players.map((p) => p.name);

it('na żywo gospodarz dopisuje i usuwa osoby bez własnego telefonu', () => {
  const s = play(lobby(ctx, ['a', 'b']), ctx, live);
  const full = play(s, ctx, add('  Ola '), add('Jan', 'evening'));
  expect(names(full)).toEqual(['Gracz a', 'Gracz b', 'Ola', 'Jan']);
  expect(errorOf(full, ctx, add('OLA', 'evening'))).toBe('name_taken');
  expect(errorOf(full, ctx, add(' '))).toBe('name_invalid');
  expect(errorOf(full, ctx, add('Ewa', 'evening', 'b'))).toBe('not_allowed');
  const ola = full.players[2]?.id ?? '';
  expect(errorOf(full, ctx, { type: 'remove', id: 'b', playerId: ola })).toBe('not_allowed');
  // Zwolniony identyfikator może wrócić, ale nigdy nie mają go dwie osoby.
  const again = play(full, ctx, { type: 'remove', id: 'a', playerId: ola }, add('Ewa'));
  expect(names(again)).toEqual(['Gracz a', 'Gracz b', 'Jan', 'Ewa']);
  expect(new Set(again.players.map((p) => p.id)).size).toBe(4);
});

it('pokój i drużyna mają ograniczoną liczbę miejsc', () => {
  const s = play(lobby(ctx, ['a', 'b']), ctx, live, ...[...'cdefg'].map((n) => add(n)));
  expect(errorOf(s, ctx, add('h'))).toBe('team_full');
  expect(errorOf(play(s, ctx, add('h', 'evening')), ctx, add('i', 'evening'))).toBe('room_full');
});

it('gra przez internet jest tylko dla osób z własnym urządzeniem', () => {
  const s = play(lobby(ctx), ctx, live, add('Ola'));
  expect(names(play(s, ctx, { type: 'setMode', id: 'a', mode: 'online' }))).not.toContain('Ola');
  expect(errorOf(lobby(ctx), ctx, add('Ola'))).toBe('not_allowed');
});

it('dopisana osoba nie zastąpi telefonu drużyny i nie zostanie gospodarzem', () => {
  const alone = play(lobby(ctx, ['a']), ctx, live, add('Jan', 'evening'));
  expect(errorOf(alone, ctx, { type: 'start', id: 'a' })).toBe('teams_not_ready');
  const left = play(alone, ctx, { type: 'leave', id: 'a' });
  expect(left.hostId).toBe('');
  expect(play(left, ctx, { type: 'join', id: 'z', name: 'Zofia' }).hostId).toBe('z');
});

it('w drużynie z dopisanymi osobami podpowiada co rundę ktoś inny', () => {
  const { players } = play(lobby(ctx, ['a', 'b']), ctx, live, add('Ola'), add('Ewa'));
  expect([1, 2, 3, 4].map((round) => speakerOf(players, 'morning', round))).toEqual([
    'Gracz a',
    'Ola',
    'Ewa',
    'Gracz a',
  ]);
  expect(speakerOf(players, 'evening', 1)).toBeNull();
});
