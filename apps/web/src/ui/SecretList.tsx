import type { Team, View } from '@przeciek/engine';
import { ui } from './ui';

interface SecretListProps {
  what: 'topics' | 'code';
  team: Team;
  /** Widok redakcji, do której należy sekret. */
  view: View;
}

/** Cztery tematy redakcji albo trzy cyfry układu. Zawsze pod zasłoną `HoldToReveal`. */
export function SecretList({ what, team, view }: SecretListProps) {
  const topics = view.ownTopics ?? [];
  const numbersOnly = what === 'code' && view.rules.numbersOnly;
  const numbers = what === 'topics' ? [1, 2, 3, 4] : (view.turns?.[team].code ?? []);
  return (
    <ol className={ui.list} data-what={what} data-numbers-only={numbersOnly}>
      {numbers.map((n) => (
        <li key={n} data-n={n}>
          <span className={ui.number}>{n}</span>
          {!numbersOnly && <span className={ui.word}>{topics[n - 1]}</span>}
        </li>
      ))}
    </ol>
  );
}
