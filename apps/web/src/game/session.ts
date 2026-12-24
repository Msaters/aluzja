import {
  type Action,
  type Context,
  createState,
  reduce,
  type State,
  type Team,
  type Word,
} from '@przeciek/engine';

/** Co widać na wspólnym urządzeniu. Każdy krok z sekretem zaczyna się od zasłony. */
export type Step =
  | { kind: 'topics'; team: Team; peek: boolean }
  | { kind: 'code'; team: Team; peek: boolean }
  | { kind: 'table' }
  | { kind: 'guesses'; team: Team }
  | { kind: 'result' }
  | { kind: 'tiebreak'; team: Team }
  | { kind: 'finished' };

export interface Session {
  readonly state: State;
  readonly step: Step;
}

export type Event =
  | { type: 'handOver' }
  | { type: 'peek'; what: 'topics' | 'code'; team: Team }
  | { type: 'openGuesses'; team: Team }
  | { type: 'toTable' }
  | { type: 'select'; by: Team; target: Team; slot: number; value: number | null }
  | { type: 'reveal' }
  | { type: 'mark'; target: Team; field: 'own' | 'rival'; on: boolean }
  | { type: 'next' }
  | { type: 'guessTopics'; team: Team; topics: readonly string[] }
  | { type: 'rematch' };

/**
 * Na jednym urządzeniu każda redakcja jest w silniku jednym graczem o identyfikatorze
 * równym jej nazwie. Dzięki temu działa ten sam silnik co przy grze przez sieć.
 */
function apply(state: State, ctx: Context, ...actions: Action[]): State {
  return actions.reduce((s, action) => {
    const r = reduce(s, action, ctx);
    if (!r.ok) throw new Error(`Silnik odrzucił ${action.type}: ${r.error}`);
    return r.state;
  }, state);
}

const claimBoth: Action[] = [
  { type: 'claimInformer', id: 'morning' },
  { type: 'claimInformer', id: 'evening' },
];
const firstTopics: Step = { kind: 'topics', team: 'morning', peek: false };

export function newSession(ctx: Context, usedWords: readonly string[] = []): Session {
  const state = apply(
    { ...createState(), usedWords },
    ctx,
    { type: 'join', id: 'morning', name: 'Poranna' },
    { type: 'join', id: 'evening', name: 'Wieczorna' },
    { type: 'setMode', id: 'morning', mode: 'live' },
    { type: 'start', id: 'morning' },
    ...claimBoth,
  );
  return { state, step: firstTopics };
}

function handOver(step: Step): Step {
  if (step.kind !== 'topics' && step.kind !== 'code') return step;
  if (step.peek) return { kind: 'table' };
  if (step.team === 'morning') return { ...step, team: 'evening' };
  return step.kind === 'topics'
    ? { kind: 'code', team: 'morning', peek: false }
    : { kind: 'table' };
}

function next(state: State, ctx: Context): Session {
  const after = apply(state, ctx, { type: 'next', id: 'morning' });
  if (after.phase === 'live')
    return {
      state: apply(after, ctx, ...claimBoth),
      step: { kind: 'code', team: 'morning', peek: false },
    };
  if (after.phase === 'tiebreak')
    return { state: after, step: { kind: 'tiebreak', team: 'morning' } };
  return { state: after, step: { kind: 'finished' } };
}

export function advance({ state, step }: Session, event: Event, ctx: Context): Session {
  switch (event.type) {
    case 'handOver':
      return { state, step: handOver(step) };
    case 'peek':
      return { state, step: { kind: event.what, team: event.team, peek: true } };
    case 'openGuesses':
      return { state, step: { kind: 'guesses', team: event.team } };
    case 'toTable':
      return { state, step: { kind: 'table' } };
    case 'select': {
      const { by, target, slot, value } = event;
      return { state: apply(state, ctx, { type: 'select', id: by, target, slot, value }), step };
    }
    case 'reveal':
      return {
        state: apply(
          state,
          ctx,
          { type: 'reveal', id: 'morning' },
          { type: 'reveal', id: 'evening' },
        ),
        step: { kind: 'result' },
      };
    case 'mark': {
      const { target, field, on } = event;
      // Wpadka to nietrafiony własny układ, a przeciek to trafiony cudzy.
      const value = field === 'own' ? (on ? 'miss' : 'hit') : on ? 'hit' : 'miss';
      return {
        state: apply(state, ctx, { type: 'mark', id: 'morning', target, field, value }),
        step,
      };
    }
    case 'next':
      return next(state, ctx);
    case 'guessTopics': {
      const { team, topics } = event;
      const after = apply(state, ctx, { type: 'guessTopics', id: team, topics });
      return after.phase === 'finished'
        ? { state: after, step: { kind: 'finished' } }
        : { state: after, step: { kind: 'tiebreak', team: 'evening' } };
    }
    case 'rematch':
      return {
        state: apply(state, ctx, { type: 'rematch', id: 'morning' }, ...claimBoth),
        step: firstTopics,
      };
  }
}

/** Losowość z przeglądarki, której nie da się przewidzieć po poprzednich wynikach. */
export function browserContext(words: readonly Word[]): Context {
  return {
    now: Date.now(),
    random: () => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 2 ** 32,
    words,
  };
}
