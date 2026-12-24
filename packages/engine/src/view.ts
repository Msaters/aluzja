import { canChat, currentScore, pausedTeam } from './reduce';
import { rivalOf, type Scores } from './rules';
import { type Stall, stallOf } from './stall';
import type {
  Code,
  Draft,
  Mode,
  Outcomes,
  Phase,
  Player,
  Result,
  Rules,
  State,
  Team,
  TeamNames,
  Winner,
} from './types';

export interface TurnView {
  readonly informerId: string | null;
  /** Układ widzi tylko informator, a po odsłonięciu wszyscy. */
  readonly code: Code | null;
  /** Tropy widać dopiero, gdy redakcja jest typowana. Informator widzi swoje wcześniej. */
  readonly clues: readonly (string | null)[] | null;
  readonly cluesReady: boolean;
  /** Zaznaczenia własnej redakcji gracza dotyczące tego układu. */
  readonly draft: Draft;
  readonly ownConfirmed: boolean;
  readonly rivalConfirmed: boolean;
  readonly marks: Outcomes;
  readonly revealed: boolean;
}

export interface View {
  readonly you: string;
  readonly team: Team;
  readonly mode: Mode;
  readonly phase: Phase;
  readonly hostId: string;
  readonly players: readonly Player[];
  readonly timerSec: number | null;
  readonly rules: Rules;
  readonly teamNames: TeamNames;
  readonly deadline: number | null;
  readonly round: number;
  readonly active: Team;
  readonly ownTopics: readonly string[] | null;
  /** Tematy rywali: `null` aż do końca gry. */
  readonly rivalTopics: readonly string[] | null;
  readonly turns: Readonly<Record<Team, TurnView>> | null;
  readonly results: readonly Result[];
  /** Razem z zaznaczeniami z trwającej tury. */
  readonly score: Scores;
  readonly topicGuess: readonly string[] | null;
  readonly rivalGuessedTopics: boolean;
  readonly winner: Winner | null;
  readonly canChat: boolean;
  /** Partia odłożona na czas pobytu w pokoju. `locked`: ten gracz już w niej grał i nie zmieni drużyny. */
  readonly paused: { readonly round: number; readonly locked: boolean } | null;
  /** Podpowiedź dla gospodarza, że gra na kogoś czeka. Pozostali dostają `null`. */
  readonly stall: Stall | null;
}

/**
 * Buduje jedyne dane, które serwer wysyła graczowi. Pola wypisujemy po kolei zamiast
 * kopiować stan, żeby nowe tajne pole nie wyciekło przez przeoczenie.
 */
export function viewFor(
  state: State,
  playerId: string,
  absentSince: ReadonlyMap<string, number> = new Map(),
): View | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return null;
  const rival = rivalOf(player.team);

  const turnView = (team: Team): TurnView | null => {
    if (!state.turns) return null;
    const turn = state.turns[team];
    const isInformer = turn.informerId === playerId;
    const onTable = turn.revealed || (state.phase === 'guess' && state.active === team);
    return {
      informerId: turn.informerId,
      code: isInformer || turn.revealed ? turn.code : null,
      clues: isInformer || onTable ? turn.clues : null,
      cluesReady: turn.clues !== null,
      draft: player.team === team ? turn.ownDraft : turn.rivalDraft,
      ownConfirmed: turn.ownConfirmed,
      rivalConfirmed: turn.rivalConfirmed,
      marks: turn.marks,
      revealed: turn.revealed,
    };
  };
  const morning = turnView('morning');
  const evening = turnView('evening');

  return {
    you: playerId,
    team: player.team,
    mode: state.mode,
    phase: state.phase,
    hostId: state.hostId,
    players: state.players,
    timerSec: state.timerSec,
    rules: state.rules,
    teamNames: state.teamNames,
    deadline: state.deadline,
    round: state.round,
    active: state.active,
    ownTopics: state.topics?.[player.team] ?? null,
    rivalTopics: state.phase === 'finished' ? (state.topics?.[rival] ?? null) : null,
    turns: morning && evening ? { morning, evening } : null,
    results: state.results,
    score: currentScore(state),
    topicGuess: state.topicGuesses[player.team],
    rivalGuessedTopics: state.topicGuesses[rival] !== null,
    winner: state.winner,
    canChat: canChat(state, playerId),
    paused: state.paused && {
      round: state.paused.round,
      locked: pausedTeam(state, player) !== undefined,
    },
    stall: state.hostId === playerId ? stallOf(state, absentSince) : null,
  };
}
