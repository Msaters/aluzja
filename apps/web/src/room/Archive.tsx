import type { Team, View } from '@przeciek/engine';
import { text } from '../text';
import { useTeamNames } from '../ui/teamNames';
import { TeamLabel, ui } from '../ui/ui';
import s from './room.module.css';

const NUMBERS = [1, 2, 3, 4];

/** Tropy, które redakcja podała już do tego numeru. */
export const earlierClues = (view: View, team: Team, n: number): string =>
  view.results
    .filter((r) => r.team === team)
    .map((r) => r.clues?.[r.code.indexOf(n)])
    .filter(Boolean)
    .join(', ');

/** Tropy podane dotąd do każdego numeru. Przy własnej redakcji także jej tematy. */
export function Archive({ team, view }: { team: Team; view: View }) {
  const names = useTeamNames();
  // Tematy rywali serwer podaje dopiero po grze.
  const topics = team === view.team ? view.ownTopics : view.rivalTopics;
  return (
    <section
      className={`${ui.card} ${s.archive}`}
      data-team={team}
      aria-label={text.online.archive(names[team])}
    >
      <header>
        <TeamLabel team={team} />
        <span className={ui.muted}>
          {team === view.team ? text.online.ownArchive : text.online.rivalArchive}
        </span>
      </header>
      <ol>
        {NUMBERS.map((n) => (
          <li key={n} data-n={n}>
            <span className={s.digit}>{n}</span>
            <span>
              {topics && <strong>{topics[n - 1]}</strong>}
              {earlierClues(view, team, n) ? (
                <span>{earlierClues(view, team, n)}</span>
              ) : topics ? null : (
                <small>{text.online.noClues}</small>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
