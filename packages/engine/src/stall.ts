import { rivalsGuess, TEAMS } from './rules';
import type { Player, State } from './types';

/** Podpowiadającego bez połączenia po 30 sekundach zastępuje ktoś z drużyny, więc czekamy trochę dłużej. */
export const AWAY_MS = 45_000;
/** Kto ma połączenie, może po prostu długo myśleć. */
export const IDLE_MS = 5 * 60_000;

/** Gra stoi, bo nie rusza się nikt z tych, na których czeka. */
export interface Stall {
  /** Od tej chwili (ms) warto powiedzieć o tym gospodarzowi. */
  readonly at: number;
  /** Czy brakuje połączenia, a nie samego ruchu. */
  readonly away: boolean;
  readonly names: readonly string[];
}

/** Na kogo czeka gra. W każdej grupie wystarczy ruch jednej osoby. */
export function waitedFor(state: State): Player[][] {
  const { phase, players, turns, active } = state;
  if (state.mode !== 'online' || !turns) return [];
  const groups = TEAMS.map((team) => {
    const members = players.filter((p) => p.team === team);
    if (phase === 'clues')
      return turns[team].clues ? [] : members.filter((p) => p.id === turns[team].informerId);
    if (phase === 'tiebreak') return state.topicGuesses[team] ? [] : members;
    if (phase !== 'guess') return [];
    const turn = turns[active];
    if (team === active)
      return turn.ownConfirmed ? [] : members.filter((p) => p.id !== turn.informerId);
    return turn.rivalConfirmed || !rivalsGuess(state) ? [] : members;
  });
  return groups.filter((group) => group.length > 0);
}

/** `absentSince` mówi, od kiedy kto jest bez połączenia. */
export function stallOf(state: State, absentSince: ReadonlyMap<string, number>): Stall | null {
  const stalls = waitedFor(state).flatMap((group): Stall[] => {
    const here = group.filter((p) => p.connected);
    const names = (here.length > 0 ? here : group).map((p) => p.name);
    if (here.length === 0) {
      const since = Math.max(...group.map((p) => absentSince.get(p.id) ?? 0));
      return [{ at: since + AWAY_MS, away: true, names }];
    }
    // Z włączonym zegarem gra sama pójdzie dalej.
    if (state.timerSec !== null || state.movedAt === null) return [];
    return [{ at: state.movedAt + IDLE_MS, away: false, names }];
  });
  return stalls.reduce<Stall | null>((first, s) => (first && first.at <= s.at ? first : s), null);
}
