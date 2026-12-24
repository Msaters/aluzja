import type { Code, Draft, Team, View } from '@przeciek/engine';

/** Jedna runda w dzienniku, tak jak na papierowej karcie. */
export interface Entry {
  readonly round: number;
  readonly clues: readonly (string | null)[];
  /** Typ redakcji, która czyta dziennik. */
  readonly picked: Draft;
  /** Prawdziwy układ, gdy już wolno go znać. */
  readonly real: Code | null;
  readonly leak: boolean;
  readonly slip: boolean;
}

/** Zapisane rundy redakcji, a na końcu trwająca, gdy widać już jej tropy. */
export function entriesOf(view: View, team: Team): Entry[] {
  const past = view.results
    .filter((r) => r.team === team)
    .map((r) => ({
      round: r.round,
      clues: r.clues ?? [],
      picked: team === view.team ? r.ownGuess : r.rivalGuess,
      real: r.code,
      leak: r.rival === 'hit',
      slip: r.own === 'miss',
    }));
  const turn = view.turns?.[team];
  if (!turn?.clues || past.some((e) => e.round === view.round)) return past;
  const { clues, draft: picked, code: real } = turn;
  return [...past, { round: view.round, clues, picked, real, leak: false, slip: false }];
}
