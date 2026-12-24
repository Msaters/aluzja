import { expect, it } from 'vitest';
import { viewFor } from '../src';
import { context, errorOf, lobby, play } from './helpers';

const ctx = context();
const named = (id: string, name: string) => ({ type: 'setTeamName', id, name }) as const;

it('każda osoba może nazwać swoją drużynę, a nazwę widzą obie', () => {
  const s = play(lobby(ctx), ctx, named('c', '  Nocne   Marki '), named('b', 'Żbiki'));
  for (const id of ['a', 'b'])
    expect(viewFor(s, id)?.teamNames).toEqual({ morning: 'Nocne Marki', evening: 'Żbiki' });
});

it('pusta nazwa przywraca domyślną, a za długa i zajęta odpadają', () => {
  const s = play(lobby(ctx), ctx, named('a', 'Żbiki'));
  expect(errorOf(s, ctx, named('b', 'zbiki'))).toBe('name_taken');
  expect(errorOf(s, ctx, named('b', 'x'.repeat(21)))).toBe('name_invalid');
  expect(play(s, ctx, named('a', ' ')).teamNames).toEqual({ morning: null, evening: null });
});

it('nazwy zostają na całą partię i po powrocie do lobby', () => {
  const s = play(lobby(ctx), ctx, named('a', 'Żbiki'), { type: 'start', id: 'a' });
  expect(errorOf(s, ctx, named('a', 'Rysie'))).toBe('wrong_phase');
  const back = play({ ...s, phase: 'finished' }, ctx, { type: 'toLobby', id: 'a' });
  expect(back.teamNames.morning).toBe('Żbiki');
});
