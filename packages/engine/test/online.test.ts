import { describe, expect, it } from 'vitest';
import {
  type Action,
  type Code,
  canChat,
  createState,
  type State,
  type Team,
  viewFor,
} from '../src';
import { context, errorOf, lobby, play } from './helpers';

const ctx = context();
const CLUES = [
  ['raz', 'dwa', 'trzy'],
  ['cztery', 'pięć', 'sześć'],
  ['siedem', 'osiem', 'dziewięć'],
];

const codeOf = (s: State, team: Team): Code => {
  if (!s.turns) throw new Error('brak rundy');
  return s.turns[team].code;
};
const informer = (s: State, team: Team): string => s.turns?.[team].informerId ?? '';
const guesser = (s: State, team: Team): string =>
  s.players.find((p) => p.team === team && p.id !== informer(s, team))?.id ?? '';

const pick = (id: string, target: Team, code: readonly number[]): Action[] => [
  ...code.map((value, slot): Action => ({ type: 'select', id, target, slot, value })),
  { type: 'confirm', id, target },
];
const wrong = ([a, b, c]: Code): number[] => [b, a, c];

const sendClues = (s: State): State => {
  const clues = CLUES[s.round - 1] ?? [];
  return play(
    s,
    ctx,
    { type: 'submitClues', id: informer(s, 'morning'), clues },
    { type: 'submitClues', id: informer(s, 'evening'), clues },
  );
};
const start = (): State => play(lobby(ctx), ctx, { type: 'start', id: 'a' });

/** Rozgrywa rundę; `leak` i `slip` wskazują redakcje, którym się to przydarza. */
function round(s0: State, { leak, slip }: { leak?: Team; slip?: Team } = {}): State {
  let s = sendClues(s0);
  for (const team of ['morning', 'evening'] as const) {
    const code = codeOf(s, team);
    const rival = team === 'morning' ? 'evening' : 'morning';
    if (s.round > 1)
      s = play(s, ctx, ...pick(guesser(s, rival), team, leak === rival ? code : wrong(code)));
    s = play(s, ctx, ...pick(guesser(s, team), team, slip === team ? wrong(code) : code));
    expect(s.phase).toBe('reveal');
    s = play(s, ctx, { type: 'next', id: 'a' });
  }
  return s;
}

describe('lobby', () => {
  it('dzieli graczy po równo i pilnuje nazw oraz liczby osób', () => {
    const s = lobby(ctx);
    expect(s.players.map((p) => p.team)).toEqual(['morning', 'evening', 'morning', 'evening']);
    expect(errorOf(s, ctx, { type: 'join', id: 'e', name: ' gracz  A ' })).toBe('name_taken');
    expect(errorOf(s, ctx, { type: 'join', id: 'e', name: '  ' })).toBe('name_invalid');
    const full = lobby(ctx, [...'abcdefgh']);
    expect(errorOf(full, ctx, { type: 'join', id: 'i', name: 'I' })).toBe('room_full');
  });

  it('startuje tylko gospodarz i tylko z dwiema osobami w redakcji', () => {
    expect(errorOf(lobby(ctx), ctx, { type: 'start', id: 'b' })).toBe('not_allowed');
    expect(errorOf(lobby(ctx, ['a', 'b', 'c']), ctx, { type: 'start', id: 'a' })).toBe(
      'teams_not_ready',
    );
  });

  it('przekazuje rolę gospodarza, gdy ten wyjdzie', () => {
    expect(play(lobby(ctx), ctx, { type: 'leave', id: 'a' }).hostId).toBe('b');
    expect(play(start(), ctx, { type: 'leave', id: 'a' }).hostId).toBe('b');
  });
});

describe('nieobecni', () => {
  const absent = (id: string): Action => ({ type: 'setConnected', id, connected: false });

  it('miejsce nieobecnego zwalnia tylko gospodarz i tylko w lobby', () => {
    const remove = (playerId: string, id = 'a'): Action => ({ type: 'remove', id, playerId });
    const s = play(lobby(ctx), ctx, absent('c'));
    expect(errorOf(s, ctx, remove('b'))).toBe('not_allowed');
    expect(errorOf(s, ctx, remove('c', 'b'))).toBe('not_allowed');
    expect(play(s, ctx, remove('c')).players.map((p) => p.id)).toEqual(['a', 'b', 'd']);
    expect(errorOf(play(start(), ctx, absent('c')), ctx, remove('c'))).toBe('wrong_phase');
  });

  it('gospodarza zastępuje pierwsza obecna osoba, o ile ktoś jest', () => {
    const s = play(start(), ctx, absent('a'), absent('b'));
    expect(play(s, ctx, { type: 'replaceHost' }).hostId).toBe('c');
    const empty = play(s, ctx, absent('c'), absent('d'));
    expect(errorOf(empty, ctx, { type: 'replaceHost' })).toBe('not_allowed');
  });
});

describe('runda online', () => {
  it('w pierwszej rundzie rywale nie przechwytują', () => {
    const s = sendClues(start());
    expect(errorOf(s, ctx, { type: 'select', id: 'b', target: 'morning', slot: 0, value: 1 })).toBe(
      'not_allowed',
    );
  });

  it('informator nie typuje własnego układu, ale przechwytuje cudzy', () => {
    const s = sendClues(round(start()));
    const own = { type: 'select', target: 'morning', slot: 0, value: 1 } as const;
    expect(errorOf(s, ctx, { ...own, id: informer(s, 'morning') })).toBe('not_allowed');
    expect(errorOf(s, ctx, { ...own, id: informer(s, 'evening') })).toBeNull();
  });

  it('informator milczy na czacie, dopóki jego układ jest tajny', () => {
    let s = start();
    const id = informer(s, 'morning');
    expect(canChat(s, id)).toBe(false);
    expect(canChat(s, guesser(s, 'morning'))).toBe(true);
    s = sendClues(s);
    s = play(s, ctx, ...pick(guesser(s, 'morning'), 'morning', codeOf(s, 'morning')));
    expect(canChat(s, id)).toBe(true);
    expect(canChat(s, informer(s, 'evening'))).toBe(false);
  });

  it('informatorzy się zmieniają, a tropu nie wolno powtórzyć', () => {
    const first = start();
    const second = round(first);
    expect(second.round).toBe(2);
    expect(informer(second, 'morning')).not.toBe(informer(first, 'morning'));
    expect(
      errorOf(second, ctx, {
        type: 'submitClues',
        id: informer(second, 'morning'),
        clues: ['RAZ', 'x', 'y'],
      }),
    ).toBe('clue_repeated');
  });

  it('ta sama cyfra przenosi się na nowe miejsce', () => {
    const s0 = sendClues(start());
    const id = guesser(s0, 'morning');
    const s = play(
      s0,
      ctx,
      { type: 'select', id, target: 'morning', slot: 0, value: 3 },
      { type: 'select', id, target: 'morning', slot: 2, value: 3 },
    );
    expect(s.turns?.morning.ownDraft).toEqual([null, null, 3]);
    expect(errorOf(s, ctx, { type: 'confirm', id, target: 'morning' })).toBe(
      'selection_incomplete',
    );
  });

  it('dwa przecieki kończą partię i odsłaniają tematy', () => {
    let s = round(start());
    s = round(s, { leak: 'morning' });
    expect(viewFor(s, 'a')?.score.morning).toEqual({ leaks: 1, slips: 0 });
    expect(viewFor(s, 'a')?.rivalTopics).toBeNull();
    s = round(s, { leak: 'morning' });
    expect(s).toMatchObject({ phase: 'finished', winner: 'morning', round: 3 });
    expect(viewFor(s, 'a')?.rivalTopics).toEqual(s.topics?.evening);
  });

  it('dwie wpadki oddają zwycięstwo rywalom', () => {
    const s = round(round(start(), { slip: 'evening' }), { slip: 'evening' });
    expect(s).toMatchObject({ phase: 'finished', winner: 'morning', round: 2 });
  });
});

describe('czas i rozłączenia', () => {
  it('po czasie puste tropy przechodzą dalej, a brak typu to wpadka', () => {
    let s = play(start(), ctx, { type: 'timeout' });
    expect(s).toMatchObject({ phase: 'guess', deadline: 90_000 });
    expect(s.turns?.morning.clues).toEqual([null, null, null]);
    s = play(s, ctx, { type: 'timeout' });
    expect(s.phase).toBe('reveal');
    expect(viewFor(s, 'a')?.score.morning.slips).toBe(1);
  });

  it('pełny, ale niezatwierdzony typ liczy się po czasie', () => {
    let s = sendClues(start());
    const id = guesser(s, 'morning');
    s = play(s, ctx, ...pick(id, 'morning', codeOf(s, 'morning')).slice(0, 3), { type: 'timeout' });
    expect(s.results[0]?.own).toBe('hit');
  });

  it('zastępca informatora dostaje nowy układ', () => {
    const s0 = start();
    const absent = informer(s0, 'morning');
    const s = play(
      s0,
      context(99),
      { type: 'setConnected', id: absent, connected: false },
      { type: 'replaceInformer', team: 'morning' },
    );
    expect(informer(s, 'morning')).not.toBe(absent);
    expect(viewFor(s, absent)?.turns?.morning.code).toBeNull();
  });
});

describe('dogrywka i rewanż', () => {
  const tied = (): State => ({ ...play(start(), ctx, { type: 'timeout' }), phase: 'tiebreak' });

  it('więcej odgadniętych tematów wygrywa, a równo to remis', () => {
    const s = tied();
    const m = [...(s.topics?.morning ?? [])];
    const e = [...(s.topics?.evening ?? [])];
    const guess = (id: string, topics: string[]): Action => ({ type: 'guessTopics', id, topics });
    expect(play(s, ctx, guess('a', e), guess('b', ['x', 'y', 'z', 'q'])).winner).toBe('morning');
    expect(play(s, ctx, guess('a', e), guess('b', m)).winner).toBe('draw');
    expect(play(s, ctx, guess('b', m), { type: 'timeout' }).winner).toBe('evening');
  });

  it('rewanż losuje nowe tematy i zeruje wynik', () => {
    const done = round(round(start(), { slip: 'evening' }), { slip: 'evening' });
    const again = play(done, ctx, { type: 'rematch', id: 'a' });
    expect(again).toMatchObject({ phase: 'clues', round: 1, results: [], winner: null });
    const before = [...(done.topics?.morning ?? []), ...(done.topics?.evening ?? [])];
    expect([...(again.topics?.morning ?? [])].some((t) => before.includes(t))).toBe(false);
  });

  it('pusty pokój nie ma widoku dla obcych', () => {
    expect(viewFor(createState(), 'x')).toBeNull();
  });
});
