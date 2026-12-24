import {
  areRulesValid,
  CLUES_PER_CODE,
  checkClues,
  countTopicHits,
  DEFAULT_RULES,
  drawCode,
  drawTopics,
  fold,
  isComplete,
  matches,
  normalize,
  rivalsGuess,
  type Scores,
  scoreOf,
  TEAMS,
  TOPICS_PER_TEAM,
  tidy,
  verdict,
} from './rules';
import { waitedFor } from './stall';
import type {
  Action,
  Context,
  Draft,
  ErrorCode,
  Mode,
  Outcome,
  Outcomes,
  Paused,
  Player,
  Reduced,
  Result,
  State,
  Team,
  TeamNames,
  Turn,
} from './types';

export const MAX_PLAYERS = 8;
export const MAX_PER_TEAM = MAX_PLAYERS - 2;
export const MAX_NAME_LENGTH = 20;
export const NO_TEAM_NAMES: TeamNames = { morning: null, evening: null };
export const DEFAULT_TIMER_SEC = 90;
export const REVEAL_SEC = 15;
const MIN_TIMER_SEC = 30;
const MAX_TIMER_SEC = 600;
const EMPTY: Draft = [null, null, null];
const UNMARKED: Outcomes = { own: null, rival: null };

/** Każdy tryb ma własny domyślny zegar i sposób liczenia punktów. */
const withMode = (state: State, mode: Mode): State => ({
  ...state,
  mode,
  timerSec: mode === 'live' ? null : DEFAULT_TIMER_SEC,
  // Przez internet każdy gra na swoim urządzeniu.
  players: mode === 'live' ? state.players : state.players.filter((p) => !p.guest),
  rules: { ...state.rules, scoring: mode === 'live' ? 'marks' : 'guesses' },
});

export function createState(mode: Mode = 'online'): State {
  const state: State = {
    mode,
    phase: 'lobby',
    hostId: '',
    players: [],
    timerSec: DEFAULT_TIMER_SEC,
    rules: DEFAULT_RULES,
    teamNames: NO_TEAM_NAMES,
    deadline: null,
    round: 0,
    topics: null,
    turns: null,
    active: 'morning',
    lastInformer: { morning: null, evening: null },
    results: [],
    topicGuesses: { morning: null, evening: null },
    winner: null,
    usedWords: [],
    paused: null,
    movedAt: null,
  };
  return withMode(state, mode);
}

/** Dwie drużyny o tej samej nazwie pomyliłyby wszystkich. */
export const sameTeamNames = ({ morning, evening }: TeamNames): boolean =>
  Boolean(morning && evening) && fold(morning ?? '') === fold(evening ?? '');

const ok = (state: State): Reduced => ({ ok: true, state });
const fail = (error: ErrorCode): Reduced => ({ ok: false, error });

export const membersOf = (state: State, team: Team): Player[] =>
  state.players.filter((p) => p.team === team);

/**
 * Drużyna, w której ktoś grał w odłożonej partii. Imię też się liczy, bo po zwolnieniu
 * miejsca ta sama osoba wraca z nowym identyfikatorem, a hasła dalej zna.
 */
export const pausedTeam = (state: State, { id, name }: Pick<Player, 'id' | 'name'>) =>
  state.paused?.members.find((p) => p.id === id || normalize(p.name) === normalize(name))?.team;

/** Osoby z własnym urządzeniem. */
export const devicesOf = (players: readonly Player[]): Player[] => players.filter((p) => !p.guest);

/**
 * Kto podpowiada w tej rundzie, gdy w drużynie są osoby wpisane przez gospodarza.
 * Bez nich `null`, bo wtedy rolę przejmuje się na własnym telefonie.
 */
export function speakerOf(players: readonly Player[], team: Team, round: number): string | null {
  const members = players.filter((p) => p.team === team);
  if (!members.some((p) => p.guest)) return null;
  return members[(round - 1) % members.length]?.name ?? null;
}

/** W trybie na żywo wystarczy jedno urządzenie na redakcję. */
export const minPerTeam = (mode: Mode): number => (mode === 'live' ? 1 : 2);

/** Informator milczy na czacie, dopóki jego własny układ jest tajny. */
export function canChat(state: State, id: string): boolean {
  const player = state.players.find((p) => p.id === id);
  if (!player || state.mode === 'live') return false;
  if (!state.turns || state.phase === 'lobby' || state.phase === 'finished') return true;
  const turn = state.turns[player.team];
  return turn.informerId !== id || turn.revealed;
}

const deadlineAfter = (seconds: number | null, now: number): number | null =>
  seconds === null ? null : now + seconds * 1000;

const newTurn = (informerId: string | null, random: () => number): Turn => ({
  code: drawCode(random),
  informerId,
  clues: null,
  ownDraft: EMPTY,
  rivalDraft: EMPTY,
  ownConfirmed: false,
  rivalConfirmed: false,
  marks: UNMARKED,
  revealed: false,
});

/** Następna obecna osoba w redakcji, licząc od ostatniego informatora. */
function nextInformer(state: State, team: Team): string | null {
  const members = membersOf(state, team);
  const last = members.findIndex((p) => p.id === state.lastInformer[team]);
  const order = members.map((_, i) => members[(last + 1 + i) % members.length] as Player);
  return (order.find((p) => p.connected) ?? order[0])?.id ?? null;
}

function startRound(state: State, ctx: Context): State {
  const live = state.mode === 'live';
  const morning = live ? null : nextInformer(state, 'morning');
  const evening = live ? null : nextInformer(state, 'evening');
  return {
    ...state,
    phase: live ? 'live' : 'clues',
    round: state.round + 1,
    active: 'morning',
    turns: { morning: newTurn(morning, ctx.random), evening: newTurn(evening, ctx.random) },
    lastInformer: live ? state.lastInformer : { morning, evening },
    deadline: deadlineAfter(state.timerSec, ctx.now),
  };
}

function startGame(state: State, ctx: Context): Reduced {
  const min = minPerTeam(state.mode);
  if (TEAMS.some((team) => devicesOf(membersOf(state, team)).length < min))
    return fail('teams_not_ready');
  const pool = ctx.words.filter((w) => state.rules.packs.includes(w.pack));
  const topics = drawTopics(pool, state.usedWords, ctx.random);
  if (!topics) return fail('not_enough_words');
  const drawn = [...topics.morning, ...topics.evening];
  const reused = drawn.some((w) => state.usedWords.includes(w));
  // Zużyte wybrane paczki zaczynają się od nowa, a hasła z pozostałych dalej są pamiętane.
  const before = reused
    ? state.usedWords.filter((used) => !pool.some((w) => w.word === used))
    : state.usedWords;
  return ok(
    startRound(
      {
        ...state,
        round: 0,
        topics,
        results: [],
        topicGuesses: { morning: null, evening: null },
        winner: null,
        usedWords: [...before, ...drawn],
      },
      ctx,
    ),
  );
}

const setTurn = (state: State, team: Team, patch: Partial<Turn>): State =>
  state.turns
    ? { ...state, turns: { ...state.turns, [team]: { ...state.turns[team], ...patch } } }
    : state;

function toGuess(state: State, team: Team, ctx: Context): State {
  return {
    ...state,
    phase: 'guess',
    active: team,
    deadline: deadlineAfter(state.timerSec, ctx.now),
  };
}

/** Rozstrzygnięcie układu: z typów, z zaznaczeń graczy albo żadne. */
function outcomesOf(state: State, turn: Turn): Outcomes {
  const { scoring } = state.rules;
  if (scoring === 'none') return UNMARKED;
  const withRival = rivalsGuess(state);
  if (scoring === 'marks')
    return { own: turn.marks.own, rival: withRival ? turn.marks.rival : null };
  const judge = (draft: Draft): Outcome =>
    isComplete(draft) ? (matches(draft, turn.code) ? 'hit' : 'miss') : null;
  return {
    own: judge(turn.ownDraft) ?? (state.mode === 'online' ? 'miss' : null),
    rival: withRival ? judge(turn.rivalDraft) : null,
  };
}

/** Punkty razem z tym, co gracze zaznaczyli w trwającej turze. */
export function currentScore(state: State): Scores {
  const turn = state.turns?.[state.active];
  const marking = state.phase === 'live' && state.rules.scoring === 'marks' && !turn?.revealed;
  const results =
    turn && marking
      ? [...state.results, { team: state.active, ...outcomesOf(state, turn) }]
      : state.results;
  return { morning: scoreOf(results, 'morning'), evening: scoreOf(results, 'evening') };
}

/** Kończy odgadywanie układu i dopisuje wynik do historii. */
function resolveTurn(state: State, team: Team): State {
  if (!state.turns) return state;
  const turn = state.turns[team];
  const result: Result = {
    round: state.round,
    team,
    code: turn.code,
    clues: turn.clues,
    ownGuess: turn.ownDraft,
    rivalGuess: turn.rivalDraft,
    ...outcomesOf(state, turn),
  };
  return { ...setTurn(state, team, { revealed: true }), results: [...state.results, result] };
}

function maybeReveal(state: State, ctx: Context, force = false): State {
  if (!state.turns) return state;
  const turn = state.turns[state.active];
  const rivalDone = !rivalsGuess(state) || turn.rivalConfirmed;
  if (!force && !(turn.ownConfirmed && rivalDone)) return state;
  return {
    ...resolveTurn(state, state.active),
    phase: 'reveal',
    deadline: deadlineAfter(REVEAL_SEC, ctx.now),
  };
}

function endRound(state: State, ctx: Context): State {
  const v = verdict(currentScore(state), state.round, state.rules);
  if (v === 'continue') return startRound(state, ctx);
  if (v === 'tiebreak')
    return { ...state, phase: 'tiebreak', deadline: deadlineAfter(state.timerSec, ctx.now) };
  return { ...state, phase: 'finished', winner: v, deadline: null };
}

function maybeEndTiebreak(state: State, force = false): State {
  const { morning, evening } = state.topicGuesses;
  if (!state.topics || (!force && !(morning && evening))) return state;
  const m = countTopicHits(morning ?? [], state.topics.evening);
  const e = countTopicHits(evening ?? [], state.topics.morning);
  const winner = m === e ? 'draw' : m > e ? 'morning' : 'evening';
  return { ...state, phase: 'finished', winner, deadline: null };
}

const cluesUsedBy = (state: State, team: Team): string[] =>
  state.results
    .filter((r) => r.team === team)
    .flatMap((r) => r.clues ?? [])
    .filter((c) => c !== null);

function handOverHost(state: State): State {
  const host = state.players.find((p) => p.id === state.hostId);
  if (host) return state;
  const next = state.players.find((p) => p.connected) ?? devicesOf(state.players)[0];
  return { ...state, hostId: next?.id ?? '' };
}

/** Sprawdza, czy ktoś o tym imieniu może zająć miejsce. */
function checkNewName(state: State, name: string): ErrorCode | null {
  if (state.phase !== 'lobby') return 'wrong_phase';
  if (state.players.length >= MAX_PLAYERS) return 'room_full';
  if (name === '' || name.length > MAX_NAME_LENGTH) return 'name_invalid';
  return state.players.some((p) => normalize(p.name) === normalize(name)) ? 'name_taken' : null;
}

function addGuest(state: State, team: Team, rawName: string): Reduced {
  if (state.mode !== 'live') return fail('not_allowed');
  const name = tidy(rawName);
  const error = checkNewName(state, name);
  if (error) return fail(error);
  if (membersOf(state, team).length >= MAX_PER_TEAM) return fail('team_full');
  let n = 1;
  while (state.players.some((p) => p.id === `gosc-${n}`)) n++;
  const guest: Player = { id: `gosc-${n}`, name, team, connected: false, guest: true };
  return ok({ ...state, players: [...state.players, guest] });
}

function join(state: State, id: string, rawName: string): Reduced {
  if (state.players.some((p) => p.id === id)) return fail('not_allowed');
  const name = tidy(rawName);
  const error = checkNewName(state, name);
  if (error) return fail(error);
  // Do odłożonej partii nowa osoba wchodzi zwykle za kogoś, kto zniknął.
  const count = (team: Team) =>
    membersOf(state, team).filter((p) => p.connected || !state.paused).length;
  const team: Team =
    pausedTeam(state, { id, name }) ??
    (count('evening') < count('morning') ? 'evening' : 'morning');
  if (membersOf(state, team).length >= MAX_PER_TEAM) return fail('team_full');
  const players = [...state.players, { id, name, team, connected: true }];
  return ok({ ...state, players, hostId: state.hostId || id });
}

interface Guess {
  /** Czy redakcja typuje własny układ, czy przechwytuje cudzy. */
  readonly own: boolean;
  readonly draft: Draft;
}

/** Sprawdza, czy gracz może teraz typować ten układ. */
function guessOf(state: State, player: Player, target: Team): Guess | ErrorCode {
  const live = state.mode === 'live';
  if (!state.turns || state.phase !== (live ? 'live' : 'guess') || state.active !== target)
    return 'wrong_phase';
  const turn = state.turns[target];
  if (turn.revealed) return 'wrong_phase';
  const own = player.team === target;
  // Na żywo jeden telefon służy całej redakcji, więc informator też może zaznaczać.
  if (own && !live && turn.informerId === player.id) return 'not_allowed';
  if (state.rules.scoring !== 'guesses' || (!own && !rivalsGuess(state))) return 'not_allowed';
  if (own ? turn.ownConfirmed : turn.rivalConfirmed) return 'not_allowed';
  return { own, draft: own ? turn.ownDraft : turn.rivalDraft };
}

function select(
  state: State,
  player: Player,
  { target, slot, value }: Extract<Action, { type: 'select' }>,
): Reduced {
  const guess = guessOf(state, player, target);
  if (typeof guess === 'string') return fail(guess);
  if (!Number.isInteger(slot) || slot < 0 || slot >= CLUES_PER_CODE)
    return fail('selection_invalid');
  if (value !== null && (!Number.isInteger(value) || value < 1 || value > TOPICS_PER_TEAM))
    return fail('selection_invalid');
  // Ta sama cyfra nie może stać dwa razy, więc wybór przenosi ją na nowe miejsce.
  const draft = guess.draft.map((d, i) => (i === slot ? value : d === value ? null : d));
  return ok(setTurn(state, target, guess.own ? { ownDraft: draft } : { rivalDraft: draft }));
}

function confirm(state: State, player: Player, target: Team, ctx: Context): Reduced {
  const guess = guessOf(state, player, target);
  if (typeof guess === 'string') return fail(guess);
  if (!isComplete(guess.draft)) return fail('selection_incomplete');
  const next = setTurn(
    state,
    target,
    guess.own ? { ownConfirmed: true } : { rivalConfirmed: true },
  );
  // Na żywo układ odsłaniają ludzie, gdy są gotowi.
  return ok(state.mode === 'live' ? next : maybeReveal(next, ctx));
}

function submitClues(
  state: State,
  player: Player,
  clues: readonly string[],
  ctx: Context,
): Reduced {
  if (state.phase !== 'clues' || !state.turns || !state.topics) return fail('wrong_phase');
  const turn = state.turns[player.team];
  if (turn.informerId !== player.id || turn.clues) return fail('not_allowed');
  const error = checkClues(clues, state.topics[player.team], cluesUsedBy(state, player.team));
  if (error) return fail(error);
  const next = setTurn(state, player.team, { clues: clues.map(tidy) });
  const both = next.turns?.morning.clues && next.turns.evening.clues;
  return ok(both ? toGuess(next, 'morning', ctx) : next);
}

function next(state: State, ctx: Context): Reduced {
  if (state.phase === 'reveal')
    return ok(state.active === 'morning' ? toGuess(state, 'evening', ctx) : endRound(state, ctx));
  if (state.phase === 'live') {
    const turn = state.turns?.[state.active];
    // Układ odsłania się tylko po to, żeby policzyć typy. Bez nich informator mówi go na głos.
    if (!turn?.revealed && (state.rules.scoring === 'guesses' || !turn?.informerId))
      return fail('not_revealed');
    const settled = turn.revealed ? state : resolveTurn(state, state.active);
    if (state.active === 'evening') return ok(endRound(settled, ctx));
    return ok({ ...settled, active: 'evening', deadline: deadlineAfter(state.timerSec, ctx.now) });
  }
  return fail('wrong_phase');
}

function timeout(state: State, ctx: Context): Reduced {
  switch (state.phase) {
    case 'clues': {
      const blank = [null, null, null];
      let s = state;
      if (!s.turns?.morning.clues) s = setTurn(s, 'morning', { clues: blank });
      if (!s.turns?.evening.clues) s = setTurn(s, 'evening', { clues: blank });
      return ok(toGuess(s, 'morning', ctx));
    }
    case 'guess':
      return ok(maybeReveal(state, ctx, true));
    case 'reveal':
      return next(state, ctx);
    case 'tiebreak':
      return ok(maybeEndTiebreak(state, true));
    case 'live':
      // Na żywo zegar tylko przypomina: rundę kończą ludzie.
      return ok({ ...state, deadline: null });
    default:
      return fail('wrong_phase');
  }
}

/** Partia toczy się dalej, więc trafia do schowka razem z tym, co tajne. */
function pauseGame(state: State): Reduced {
  if (state.mode !== 'online' || !state.turns || state.phase === 'finished')
    return fail('wrong_phase');
  const { phase, round, topics, turns, active, lastInformer, results, topicGuesses } = state;
  const members = state.players.map(({ id, name, team }) => ({ id, name, team }));
  const paused: Paused = {
    ...{ phase, round, topics, turns, active, lastInformer, results, topicGuesses },
    members,
  };
  return ok({ ...backToLobby(state), paused });
}

function continueGame(state: State, ctx: Context): Reduced {
  if (!state.paused?.turns) return fail('wrong_phase');
  const present = (team: Team) => membersOf(state, team).filter((p) => p.connected).length;
  if (TEAMS.some((team) => present(team) < minPerTeam(state.mode))) return fail('teams_not_ready');
  const { members, ...game } = state.paused;
  const seconds = game.phase === 'reveal' ? REVEAL_SEC : state.timerSec;
  let next: State = {
    ...state,
    ...game,
    paused: null,
    deadline: deadlineAfter(seconds, ctx.now),
  };
  if (game.phase !== 'clues') return ok(next);
  for (const team of TEAMS) {
    const { informerId, clues } = game.turns?.[team] ?? {};
    if (clues || next.players.some((p) => p.id === informerId && p.connected)) continue;
    // Podpowiadający nie wrócił, więc jego rolę przejmuje następna osoba, z nowym układem.
    const heir = nextInformer(next, team);
    next = {
      ...setTurn(next, team, newTurn(heir, ctx.random)),
      lastInformer: { ...next.lastInformer, [team]: heir },
    };
  }
  return ok(next);
}

/** Pokój z tymi samymi graczami i ustawieniami, ale bez partii. */
const backToLobby = (state: State): State => ({
  ...createState(),
  mode: state.mode,
  timerSec: state.timerSec,
  rules: state.rules,
  teamNames: state.teamNames,
  hostId: state.hostId,
  players: state.players,
  usedWords: state.usedWords,
});

/** Zmiany, które nie są ruchem w grze, więc nie znaczą, że gra idzie dalej. */
const NOT_MOVES: ReadonlySet<Action['type']> = new Set([
  'join',
  'leave',
  'setConnected',
  'replaceHost',
]);

export function reduce(state: State, action: Action, ctx: Context): Reduced {
  const result = step(state, action, ctx);
  if (!result.ok || result.state === state || NOT_MOVES.has(action.type)) return result;
  return ok({ ...result.state, movedAt: ctx.now });
}

function step(state: State, action: Action, ctx: Context): Reduced {
  if (action.type === 'timeout') return timeout(state, ctx);
  if (action.type === 'join') return join(state, action.id, action.name);
  if (action.type === 'replaceInformer') {
    if (state.phase !== 'clues' || !state.turns) return fail('wrong_phase');
    if (state.turns[action.team].clues) return fail('not_allowed');
    const informerId = nextInformer(state, action.team);
    // Zamiana ma sens tylko na kogoś, kto jest obecny.
    if (!state.players.some((p) => p.id === informerId && p.connected)) return fail('not_allowed');
    if (!informerId || informerId === state.turns[action.team].informerId)
      return fail('not_allowed');
    const turns = { ...state.turns, [action.team]: newTurn(informerId, ctx.random) };
    return ok({
      ...state,
      turns,
      lastInformer: { ...state.lastInformer, [action.team]: informerId },
      deadline: deadlineAfter(state.timerSec, ctx.now),
    });
  }

  if (action.type === 'replaceHost') {
    const heir = state.players.find((p) => p.connected && p.id !== state.hostId);
    return heir ? ok({ ...state, hostId: heir.id }) : fail('not_allowed');
  }

  const player = state.players.find((p) => p.id === action.id);
  if (!player) return fail('unknown_player');
  const isHost = state.hostId === player.id;
  const lobby = state.phase === 'lobby';

  switch (action.type) {
    case 'setConnected': {
      const players = state.players.map((p) =>
        p.id === player.id ? { ...p, connected: action.connected } : p,
      );
      return ok({ ...state, players });
    }
    case 'leave': {
      // W trakcie partii, także odłożonej, miejsce zostaje, żeby można było wrócić.
      const freesSeat = lobby && !state.paused;
      const players = freesSeat
        ? state.players.filter((p) => p.id !== player.id)
        : state.players.map((p) => (p.id === player.id ? { ...p, connected: false } : p));
      if (freesSeat) return ok(handOverHost({ ...state, players }));
      const heir = players.find((p) => p.connected);
      return ok({ ...state, players, hostId: isHost && heir ? heir.id : state.hostId });
    }
    case 'remove': {
      // Zwalnia miejsce kogoś, kto zniknął bez wychodzenia. Obecnych nie da się wyrzucić.
      if (!lobby) return fail('wrong_phase');
      const absent = state.players.find((p) => p.id === action.playerId && !p.connected);
      if (!isHost || !absent) return fail('not_allowed');
      return ok({ ...state, players: state.players.filter((p) => p !== absent) });
    }
    case 'addGuest':
      return isHost ? addGuest(state, action.team, action.name) : fail('not_allowed');
    case 'switchTeam': {
      if (!lobby) return fail('wrong_phase');
      if (player.team === action.team) return ok(state);
      if (pausedTeam(state, player)) return fail('not_allowed');
      if (membersOf(state, action.team).length >= MAX_PER_TEAM) return fail('team_full');
      const players = state.players.map((p) =>
        p.id === player.id ? { ...p, team: action.team } : p,
      );
      return ok({ ...state, players });
    }
    case 'setTeamName': {
      if (!lobby && state.phase !== 'live') return fail('wrong_phase');
      const name = tidy(action.name);
      if (name.length > MAX_NAME_LENGTH) return fail('name_invalid');
      const teamNames = { ...state.teamNames, [player.team]: name || null };
      return sameTeamNames(teamNames) ? fail('name_taken') : ok({ ...state, teamNames });
    }
    case 'setMode': {
      if (!lobby || state.paused) return fail('wrong_phase');
      if (!isHost) return fail('not_allowed');
      return ok(action.mode === state.mode ? state : withMode(state, action.mode));
    }
    case 'setTimer': {
      if (!lobby) return fail('wrong_phase');
      if (!isHost) return fail('not_allowed');
      const s = action.seconds;
      if (s !== null && (!Number.isInteger(s) || s < MIN_TIMER_SEC || s > MAX_TIMER_SEC))
        return fail('timer_invalid');
      return ok({ ...state, timerSec: s });
    }
    case 'setRules': {
      // Na żywo zasady można zmienić także w trakcie partii, bo wszyscy siedzą razem.
      if ((!lobby || state.paused) && state.phase !== 'live') return fail('wrong_phase');
      if (!isHost) return fail('not_allowed');
      const { scoring, leaks, slips, rivalsFrom, numbersOnly, packs, theme } = action.rules;
      if (!areRulesValid(action.rules) || (state.mode === 'online' && scoring !== 'guesses'))
        return fail('rules_invalid');
      return ok({
        ...state,
        rules: { scoring, leaks, slips, rivalsFrom, numbersOnly, packs, theme },
      });
    }
    case 'start':
      if (!lobby || state.paused) return fail('wrong_phase');
      return isHost ? startGame(state, ctx) : fail('not_allowed');
    case 'submitClues':
      return submitClues(state, player, action.clues, ctx);
    case 'claimInformer': {
      if (state.phase !== 'live' || !state.turns) return fail('wrong_phase');
      const turn = state.turns[player.team];
      if (state.active !== player.team) return fail('not_allowed');
      if (turn.revealed) return fail('wrong_phase');
      if (turn.informerId === player.id) return ok(state);
      // Przejęcie roli losuje nowy układ, bo poprzedni ktoś już widział.
      return ok(
        turn.informerId === null
          ? setTurn(state, player.team, { informerId: player.id })
          : setTurn(state, player.team, newTurn(player.id, ctx.random)),
      );
    }
    case 'select':
      return select(state, player, action);
    case 'confirm':
      return confirm(state, player, action.target, ctx);
    case 'reveal': {
      if (state.phase !== 'live' || !state.turns) return fail('wrong_phase');
      const turn = state.turns[player.team];
      if (turn.revealed) return fail('wrong_phase');
      if (state.rules.scoring !== 'guesses' || turn.informerId !== player.id)
        return fail('not_allowed');
      return ok(resolveTurn(state, player.team));
    }
    case 'mark': {
      if (state.phase !== 'live' || !state.turns) return fail('wrong_phase');
      if (state.rules.scoring === 'none') return fail('not_allowed');
      if (action.field === 'rival' && !rivalsGuess(state)) return fail('not_allowed');
      const turn = state.turns[action.target];
      if (!turn.revealed) {
        if (state.rules.scoring !== 'marks' || !turn.informerId) return fail('not_revealed');
        const marks = { ...turn.marks, [action.field]: action.value };
        return ok(setTurn(state, action.target, { marks }));
      }
      const results = state.results.map((r) =>
        r.round === state.round && r.team === action.target
          ? { ...r, [action.field]: action.value }
          : r,
      );
      return ok({ ...state, results });
    }
    case 'next':
      // Na żywo rundę zamyka każdy, online tylko gospodarz.
      return isHost || state.mode === 'live' ? next(state, ctx) : fail('not_allowed');
    case 'finish':
      // Kto wygrał, wiedzą tylko gracze, bo sami liczyli punkty.
      if (state.phase !== 'live') return fail('wrong_phase');
      if (state.rules.scoring !== 'none') return fail('not_allowed');
      return ok({ ...state, phase: 'finished', winner: null, deadline: null });
    case 'guessTopics': {
      if (state.phase !== 'tiebreak') return fail('wrong_phase');
      if (state.topicGuesses[player.team]) return fail('not_allowed');
      const { topics } = action;
      if (topics.length !== TOPICS_PER_TEAM || topics.some((t) => tidy(t).length > 40))
        return fail('topics_invalid');
      const topicGuesses = { ...state.topicGuesses, [player.team]: topics.map(tidy) };
      return ok(maybeEndTiebreak({ ...state, topicGuesses }));
    }
    case 'rematch':
      if (state.phase !== 'finished') return fail('wrong_phase');
      return isHost ? startGame(state, ctx) : fail('not_allowed');
    case 'toLobby':
      if (state.phase !== 'finished') return fail('wrong_phase');
      if (!isHost) return fail('not_allowed');
      return ok(backToLobby(state));
    case 'pauseGame':
      return isHost ? pauseGame(state) : fail('not_allowed');
    case 'continueGame':
      return isHost ? continueGame(state, ctx) : fail('not_allowed');
    case 'resetGame':
      if (!state.paused) return fail('wrong_phase');
      return isHost ? ok({ ...state, paused: null }) : fail('not_allowed');
    case 'active':
      // Liczy się tylko ktoś, na kogo gra czeka bez zegara.
      return state.timerSec === null && waitedFor(state).flat().includes(player)
        ? ok({ ...state })
        : ok(state);
  }
}
