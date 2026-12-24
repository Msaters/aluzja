import { expect, it } from 'vitest';
import {
  type Action,
  DEFAULT_RULES,
  type Mode,
  reduce,
  rivalOf,
  type Scoring,
  type State,
  viewFor,
} from '../src';
import { context, lobby, play, seeded, words } from './helpers';

/** Losowa akcja: czasem sensowna, czasem niedozwolona, jak od nieuczciwego klienta. */
function randomAction(s: State, random: () => number, step: number): Action {
  const of = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
  const id = of(s.players).id;
  const target = of(['morning', 'evening'] as const);
  return of<() => Action>([
    () => ({ type: 'submitClues', id, clues: [`t${step}a`, `t${step}b`, `t${step}c`] }),
    () => ({ type: 'claimInformer', id }),
    () => ({ type: 'select', id, target, slot: of([0, 1, 2]), value: of([1, 2, 3, 4, null]) }),
    () => ({ type: 'select', id, target, slot: of([0, 1, 2]), value: of([1, 2, 3, 4]) }),
    () => ({ type: 'confirm', id, target }),
    () => ({ type: 'reveal', id }),
    () => ({
      type: 'mark',
      id,
      target,
      field: of(['own', 'rival']),
      value: of(['hit', 'miss', null]),
    }),
    () => ({ type: 'next', id }),
    () => ({ type: 'guessTopics', id, topics: [of(words).word, of(words).word, 'x', 'y'] }),
    () => ({ type: 'setConnected', id, connected: random() > 0.3 }),
    () => ({ type: 'replaceInformer', team: target }),
    () => ({ type: 'replaceHost' }),
    () => ({ type: 'remove', id, playerId: of(s.players).id }),
    () => (random() < 0.15 ? { type: 'timeout' } : { type: 'next', id }),
  ])();
}

/** Szuka w widoku każdego gracza rzeczy, których nie wolno mu znać. Zwykłe porównania zamiast
 *  `expect`, bo wykonuje się to setki tysięcy razy. */
function findLeak(s: State): string | null {
  if (!s.turns || !s.topics) return null;
  for (const p of s.players) {
    const view = viewFor(s, p.id);
    if (!view?.turns) return `${p.name}: brak widoku`;
    if (s.phase !== 'finished') {
      // Własny typ z dogrywki może przypadkiem trafić w temat rywali i to nie jest wyciek.
      const json = JSON.stringify({ ...view, topicGuess: null });
      const topic = s.topics[rivalOf(p.team)].find((t) => json.includes(`"${t}"`));
      if (topic) return `${p.name} widzi temat rywali: ${topic} (${s.phase})`;
    }
    for (const team of ['morning', 'evening'] as const) {
      const turn = s.turns[team];
      const seen = view.turns[team];
      const mayKnow = turn.revealed || turn.informerId === p.id;
      if (String(seen.code) !== String(mayKnow ? turn.code : null))
        return `${p.name}: układ ${team}`;
      const onTable = mayKnow || (s.phase === 'guess' && s.active === team);
      if (!onTable && seen.clues) return `${p.name}: tropy ${team} przed czasem`;
      if (String(seen.draft) !== String(p.team === team ? turn.ownDraft : turn.rivalDraft))
        return `${p.name}: cudze zaznaczenia ${team}`;
    }
  }
  return null;
}

it.each<[Mode, Scoring, number]>([
  ['online', 'guesses', 1500],
  ['live', 'guesses', 1500],
  ['live', 'marks', 500],
])(
  '%s, punkty %s: %i losowych partii kończy się bez błędu i bez wycieku',
  (mode, scoring, games) => {
    let finished = 0;
    const winners = new Set<string | null>();
    for (let seed = 1; seed <= games; seed++) {
      const random = seeded(seed);
      const ctx = { ...context(seed + 10_000), random };
      const ids = [...'abcdefgh'].slice(0, 4 + (seed % 5));
      let s = play(
        lobby(ctx, ids),
        ctx,
        { type: 'setMode', id: 'a', mode },
        { type: 'setRules', id: 'a', rules: { ...DEFAULT_RULES, scoring } },
        { type: 'start', id: 'a' },
      );
      for (let step = 0; step < 6000 && s.phase !== 'finished'; step++) {
        const r = reduce(s, randomAction(s, random, step), ctx);
        if (!r.ok) continue;
        s = r.state;
        if (s.round > 8) throw new Error(`partia ${seed}: runda ${s.round}`);
        const leak = step % 7 === 0 || s.phase === 'tiebreak' ? findLeak(s) : null;
        if (leak) throw new Error(`partia ${seed}, krok ${step}: ${leak}`);
      }
      if (s.phase === 'finished') finished++;
      winners.add(s.winner);
    }
    expect(finished).toBe(games);
    expect([...winners].sort()).toEqual(['draw', 'evening', 'morning']);
  },
  60_000,
);
