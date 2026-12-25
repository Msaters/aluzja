import {
  type Action,
  type Context,
  createState,
  type Mode,
  PACKS,
  reduce,
  type State,
  viewFor,
  type Word,
} from '@przeciek/engine';
import { describe, expect, it } from 'vitest';
import { advance, type Event, newSession, SHARED_DEVICE_RULES } from '../src/game/session';
import { deviceCues, hasNewMessage, moveOf, roomCues } from '../src/sound/cues';
import { loadVolume } from '../src/sound/player';

const words: Word[] = Array.from({ length: 40 }, (_, i) => ({
  word: `hasło ${i}`,
  category: `kategoria ${i}`,
  pack: PACKS[0],
  ambiguous: false,
  twins: [],
}));
const ctx: Context = { now: 0, random: () => 0.3, words };

const act = (state: State, ...actions: Action[]): State =>
  actions.reduce((s, action) => {
    const r = reduce(s, action, ctx);
    if (!r.ok) throw new Error(`${action.type}: ${r.error}`);
    return r.state;
  }, state);
const view = (state: State, id: string) => {
  const v = viewFor(state, id);
  if (!v) throw new Error(`Brak gracza ${id}`);
  return v;
};
/** Co słyszy każdy gracz po ruchach. */
const heard = (state: State, ...actions: Action[]) => {
  const after = act(state, ...actions);
  return Object.fromEntries(
    state.players.map(({ id }) => [id, roomCues(view(state, id), view(after, id))]),
  );
};

/** Poranna: a, c. Wieczorna: b, d. Gospodarzem jest a. */
const lobby = (mode: Mode) => {
  const state = createState(mode);
  return act(
    // Rywale typują od razu, żeby wystarczyła jedna runda.
    { ...state, rules: { ...state.rules, rivalsFrom: 1 } },
    ...['a', 'b', 'c', 'd'].map((id): Action => ({ type: 'join', id, name: id })),
  );
};
const start: Action = { type: 'start', id: 'a' };
const clues = (id: string): Action => ({
  type: 'submitClues',
  id,
  clues: [`${id} raz`, `${id} dwa`, `${id} trzy`],
});
const pick = (state: State, id: string, code: readonly number[]): State =>
  act(
    state,
    ...code.map(
      (value, slot): Action => ({
        type: 'select',
        id,
        target: state.active,
        slot,
        value,
      }),
    ),
  );

describe('przez internet', () => {
  const writing = act(lobby('online'), start);
  const guessing = act(writing, clues('a'), clues('b'));

  it('kolej słyszy tylko ten, kto ma ruch', () => {
    expect(heard(lobby('online'), start)).toEqual({
      a: ['start', 'turn'],
      b: ['start', 'turn'],
      c: ['start'],
      d: ['start'],
    });
    expect(heard(act(writing, clues('a')), clues('b'))).toEqual({
      a: ['next'],
      b: ['turn'],
      c: ['turn'],
      d: ['turn'],
    });
  });

  it('numery drużyny słyszy tylko ona, a zatwierdzenie wszyscy', () => {
    const select: Action = { type: 'select', id: 'c', target: 'morning', slot: 0, value: 2 };
    expect(heard(guessing, select)).toEqual({ a: ['tap'], b: [], c: ['tap'], d: [] });
    const ready = pick(guessing, 'c', [1, 2, 3]);
    const sent = heard(ready, { type: 'confirm', id: 'c', target: 'morning' });
    expect(sent).toEqual({ a: ['sent'], b: ['sent'], c: ['sent'], d: ['sent'] });
  });

  it('przed odsłonięciem dobry i zły typ brzmią tak samo', () => {
    const { code } = guessing.turns?.morning ?? { code: [] };
    const wrong = [...code].reverse();
    const sounds = (typed: readonly number[]) => {
      const ready = pick(guessing, 'c', typed);
      return [
        heard(guessing, {
          type: 'select',
          id: 'c',
          target: 'morning',
          slot: 0,
          value: typed[0] ?? 1,
        }),
        heard(ready, { type: 'confirm', id: 'c', target: 'morning' }),
      ];
    };
    expect(sounds(code)).toEqual(sounds(wrong));
  });

  it('po odsłonięciu słychać wynik', () => {
    const { code } = guessing.turns?.morning ?? { code: [] };
    const wrong = [...code].reverse();
    const reveal = (own: readonly number[], rival: readonly number[]) => {
      const typed = act(pick(guessing, 'c', own), { type: 'confirm', id: 'c', target: 'morning' });
      return heard(pick(typed, 'b', rival), { type: 'confirm', id: 'b', target: 'morning' }).d;
    };
    expect(reveal(code, wrong)).toEqual(['hit']);
    expect(reveal(code, code)).toEqual(['leak']);
    expect(reveal(wrong, wrong)).toEqual(['miss']);
    expect(reveal(wrong, code)).toEqual(['miss', 'leak']);
  });

  it('nie sygnalizuje kolei komuś, kto już zatwierdził', () => {
    const done = act(pick(guessing, 'c', [1, 2, 3]), {
      type: 'confirm',
      id: 'c',
      target: 'morning',
    });
    expect(moveOf(view(guessing, 'c'))).not.toBeNull();
    expect(moveOf(view(done, 'c'))).toBeNull();
    expect(moveOf(view(guessing, 'a'))).toBeNull();
  });

  it('w pokoju słychać, że ktoś doszedł albo wyszedł', () => {
    const room = lobby('online');
    expect(heard(room, { type: 'join', id: 'e', name: 'e' }).a).toEqual(['join']);
    expect(heard(room, { type: 'switchTeam', id: 'b', team: 'morning' }).a).toEqual(['tap']);
    expect(roomCues(view(room, 'a'), view(act(room, { type: 'leave', id: 'd' }), 'a'))).toEqual([
      'leave',
    ]);
  });
});

describe('na żywo na kilku telefonach', () => {
  const live = act(lobby('live'), start);

  it('wspólne dźwięki gra tylko telefon gospodarza, a turę słyszy cała drużyna', () => {
    expect(heard(lobby('live'), start)).toEqual({
      a: ['start', 'turn'],
      b: [],
      c: ['turn'],
      d: [],
    });
    const claimed = act(live, { type: 'claimInformer', id: 'a' });
    const slip: Action = { type: 'mark', id: 'b', target: 'morning', field: 'own', value: 'miss' };
    expect(heard(claimed, slip)).toEqual({ a: ['miss'], b: [], c: [], d: [] });
    expect(heard(claimed, { type: 'next', id: 'a' })).toEqual({
      a: ['next'],
      b: ['turn'],
      c: [],
      d: ['turn'],
    });
  });

  it('słychać koniec czasu', () => {
    const timed = { ...act(live, { type: 'claimInformer', id: 'a' }), deadline: 5 };
    expect(heard(timed, { type: 'timeout' })).toEqual({ a: ['timeUp'], b: [], c: [], d: [] });
  });
});

describe('na jednym urządzeniu', () => {
  const rules = { ...SHARED_DEVICE_RULES, scoring: 'guesses', rivalsFrom: 1 } as const;

  /** Cała tura z podanymi typami. Zwraca dźwięki do odsłonięcia i po nim. */
  function turn(own: 'right' | 'wrong', rival: 'right' | 'wrong') {
    let session = newSession(ctx, { rules });
    const sounds = [deviceCues(null, session)];
    const send = (...events: Event[]) => {
      for (const event of events) {
        const next = advance(session, event, ctx);
        sounds.push(deviceCues(session, next));
        session = next;
      }
    };
    send({ type: 'handOver' }, { type: 'handOver' }, { type: 'handOver' }, { type: 'openGuesses' });
    const code = session.state.turns?.morning.code ?? [];
    for (const guess of [rival, own]) {
      const typed = guess === 'right' ? code : [...code].reverse();
      send(
        { type: 'startGuess' },
        ...typed.map((value, slot): Event => ({ type: 'select', slot, value })),
        { type: 'confirmGuess' },
      );
    }
    const before = sounds.splice(0);
    send({ type: 'reveal' });
    return { before, after: sounds };
  }

  it('do odsłonięcia układu dźwięki nie zależą od typów', () => {
    const { before } = turn('right', 'right');
    expect(before.flat()).toEqual([
      ...['start', 'turn', 'turn', 'next', 'turn'],
      ...['tap', 'tap', 'tap', 'turn', 'tap', 'tap', 'tap', 'sent'],
    ]);
    for (const own of ['right', 'wrong'] as const)
      for (const rival of ['right', 'wrong'] as const)
        expect(turn(own, rival).before).toEqual(before);
    expect(turn('right', 'wrong').after).toEqual([['hit']]);
    expect(turn('wrong', 'right').after).toEqual([['miss', 'leak']]);
  });

  it('podglądanie haseł i układu jest ciche', () => {
    let session = newSession(ctx, { rules });
    for (let i = 0; i < 3; i++) session = advance(session, { type: 'handOver' }, ctx);
    const peek = advance(session, { type: 'peek', what: 'code', team: 'morning' }, ctx);
    expect(deviceCues(session, peek)).toEqual([]);
    expect(deviceCues(peek, advance(peek, { type: 'handOver' }, ctx))).toEqual([]);
  });

  it('powrót do zapisanej partii jest cichy', () => {
    const session = newSession(ctx, { rules });
    const later = advance(session, { type: 'handOver' }, ctx);
    expect(deviceCues(null, later)).toEqual([]);
  });
});

it('dźwięk wiadomości jest tylko przy cudzej i nowej', () => {
  const [mine, theirs] = [
    { id: 1, playerId: 'a', text: 'hej' },
    { id: 2, playerId: 'c', text: 'cześć' },
  ];
  expect(hasNewMessage([], [mine], 'a')).toBe(false);
  expect(hasNewMessage([mine], [mine, theirs], 'a')).toBe(true);
  expect(hasNewMessage([mine, theirs], [mine, theirs], 'a')).toBe(false);
});

it('pamięta głośność, a zły zapis zastępuje domyślną', () => {
  const saved = (value: string | null) => () => ({ getItem: () => value, setItem: () => {} });
  expect(loadVolume(saved('off'))).toBe('off');
  expect(loadVolume(saved('ryk'))).toBe('medium');
  expect(loadVolume(saved(null))).toBe('medium');
});
