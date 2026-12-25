import {
  type Action,
  type Context,
  createState,
  DEFAULT_RULES,
  NO_TEAM_NAMES,
  type Outcome,
  type Rules,
  reduce,
  rivalOf,
  rivalsGuess,
  type State,
  TEAMS,
  type Team,
  type TeamNames,
  type Word,
} from '@przeciek/engine';

/** Co widać na wspólnym urządzeniu. Każdy krok z sekretem zaczyna się od zasłony. */
export type Step =
  | { kind: 'topics'; team: Team; peek: boolean }
  | { kind: 'code'; team: Team; peek: boolean }
  | { kind: 'table' }
  | { kind: 'settings' }
  /** Typuje jedna redakcja. Zanim zacznie, rywale oddają jej urządzenie. */
  | { kind: 'guess'; team: Team; ready: boolean }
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
  | { type: 'openSettings' }
  | { type: 'setRules'; rules: Rules; teamNames: TeamNames }
  | { type: 'openGuesses' }
  | { type: 'startGuess' }
  | { type: 'confirmGuess' }
  | { type: 'toTable' }
  | { type: 'select'; slot: number; value: number | null }
  | { type: 'reveal' }
  | { type: 'mark'; target: Team; field: 'own' | 'rival'; value: Outcome }
  | { type: 'next' }
  | { type: 'finish' }
  /** Porzucenie zapisanej partii z ekranu startowego, w dowolnej chwili i bez wyniku. */
  | { type: 'abandon' }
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

/** Losuje układ redakcji, której tura właśnie się zaczyna, i zaprasza jej informatora. Zegar rusza od nowa. */
function startTurn(state: State, ctx: Context): Session {
  const team = state.active;
  const { timerSec } = state;
  const deadline = timerSec === null ? null : ctx.now + timerSec * 1000;
  return {
    state: apply({ ...state, deadline }, ctx, { type: 'claimInformer', id: team }),
    step: { kind: 'code', team, peek: false },
  };
}
const firstTopics: Step = { kind: 'topics', team: 'morning', peek: false };

/** Przy jednym urządzeniu ludzie rozmawiają, więc sami też zaznaczają wynik. */
export const SHARED_DEVICE_RULES: Rules = {
  ...DEFAULT_RULES,
  scoring: 'marks',
  numbersOnly: true,
};

export interface Setup {
  readonly rules?: Rules;
  readonly teamNames?: TeamNames;
  readonly usedWords?: readonly string[];
  readonly timerSec?: number | null;
  /** Imiona w kolejności podpowiadania. Puste, gdy nikt ich nie wpisał. */
  readonly names?: Readonly<Record<Team, readonly string[]>>;
}

export function newSession(
  ctx: Context,
  {
    rules = SHARED_DEVICE_RULES,
    teamNames = NO_TEAM_NAMES,
    usedWords = [],
    timerSec = null,
    names = { morning: [], evening: [] },
  }: Setup = {},
): Session {
  // Pierwsza osoba z listy zajmuje miejsce drużyny w silniku, a pozostałe są do niej dopisane.
  const guests = TEAMS.flatMap((team) =>
    names[team].slice(1).map((name): Action => ({ type: 'addGuest', id: 'morning', team, name })),
  );
  const state = apply(
    { ...createState(), teamNames, usedWords },
    ctx,
    { type: 'join', id: 'morning', name: names.morning[0] ?? 'Poranna' },
    { type: 'join', id: 'evening', name: names.evening[0] ?? 'Wieczorna' },
    { type: 'setMode', id: 'morning', mode: 'live' },
    { type: 'setTimer', id: 'morning', seconds: timerSec },
    { type: 'setRules', id: 'morning', rules },
    ...guests,
    { type: 'start', id: 'morning' },
  );
  return { state, step: firstTopics };
}

function handOver({ state, step }: Session, ctx: Context): Session {
  if (step.kind !== 'topics' && step.kind !== 'code') return { state, step };
  if (step.peek || step.kind === 'code') return { state, step: { kind: 'table' } };
  if (step.team === 'morning') return { state, step: { ...step, team: 'evening' } };
  return startTurn(state, ctx);
}

/** Kto jeszcze nie zatwierdził typu. Rywale typują pierwsi, żeby nie słyszeli narady swoich. */
export function nextGuesser(state: State): Team | null {
  const target = state.active;
  const turn = state.turns?.[target];
  if (!turn || state.rules.scoring !== 'guesses') return null;
  if (rivalsGuess(state) && !turn.rivalConfirmed) return rivalOf(target);
  return turn.ownConfirmed ? null : target;
}

function askNextGuesser(state: State): Session {
  const team = nextGuesser(state);
  return { state, step: team ? { kind: 'guess', team, ready: false } : { kind: 'table' } };
}

function next(state: State, ctx: Context): Session {
  const after = apply(state, ctx, { type: 'next', id: 'morning' });
  if (after.phase === 'live') return startTurn(after, ctx);
  if (after.phase === 'tiebreak')
    return { state: after, step: { kind: 'tiebreak', team: 'morning' } };
  return { state: after, step: { kind: 'finished' } };
}

export function advance({ state, step }: Session, event: Event, ctx: Context): Session {
  switch (event.type) {
    case 'handOver':
      return handOver({ state, step }, ctx);
    case 'peek':
      return { state, step: { kind: event.what, team: event.team, peek: true } };
    case 'openSettings':
      return { state, step: { kind: 'settings' } };
    case 'setRules':
      return {
        state: {
          ...apply(state, ctx, { type: 'setRules', id: 'morning', rules: event.rules }),
          teamNames: event.teamNames,
        },
        step: { kind: 'table' },
      };
    case 'openGuesses':
      return askNextGuesser(state);
    case 'startGuess':
      return { state, step: step.kind === 'guess' ? { ...step, ready: true } : step };
    case 'toTable':
      return { state, step: { kind: 'table' } };
    case 'select': {
      if (step.kind !== 'guess') return { state, step };
      const { slot, value } = event;
      const target = state.active;
      return {
        state: apply(state, ctx, { type: 'select', id: step.team, target, slot, value }),
        step,
      };
    }
    case 'confirmGuess':
      if (step.kind !== 'guess') return { state, step };
      return askNextGuesser(
        apply(state, ctx, { type: 'confirm', id: step.team, target: state.active }),
      );
    case 'reveal':
      return {
        state: apply(state, ctx, { type: 'reveal', id: state.active }),
        step: { kind: 'result' },
      };
    case 'mark': {
      const { target, field, value } = event;
      return {
        state: apply(state, ctx, { type: 'mark', id: 'morning', target, field, value }),
        step,
      };
    }
    case 'next':
      return next(state, ctx);
    case 'finish':
      return {
        state: apply(state, ctx, { type: 'finish', id: 'morning' }),
        step: { kind: 'finished' },
      };
    case 'abandon':
      // Stan zostaje, żeby następna partia pamiętała ustawienia i nie powtórzyła haseł.
      return { state, step: { kind: 'finished' } };
    case 'guessTopics': {
      const { team, topics } = event;
      const after = apply(state, ctx, { type: 'guessTopics', id: team, topics });
      return after.phase === 'finished'
        ? { state: after, step: { kind: 'finished' } }
        : { state: after, step: { kind: 'tiebreak', team: 'evening' } };
    }
    case 'rematch':
      return {
        state: apply(state, ctx, { type: 'rematch', id: 'morning' }),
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
