import { rivalOf, type Team, type View } from '@przeciek/engine';
import { useState } from 'react';
import { text } from '../text';
import { useWording } from '../ui/theme';
import { BarButton, Button, Choice, Sheet, ui } from '../ui/ui';
import { Archive } from './Archive';
import { Clock, type Timing } from './Clock';
import { type Entry, entriesOf } from './entries';
import s from './Notebook.module.css';

function Rounds({ entries, mine }: { entries: readonly Entry[]; mine: boolean }) {
  const words = useWording();
  if (entries.length === 0)
    return (
      <p className={ui.muted}>{mine ? words.notebook.emptyOurs : text.notebook.emptyTheirs}</p>
    );
  return (
    <table className={s.rounds}>
      <thead>
        <tr>
          <th scope="col">{text.notebook.clue}</th>
          <th scope="col">{text.notebook.picked}</th>
          <th scope="col">{text.notebook.real}</th>
        </tr>
      </thead>
      {entries.map(({ round, clues, picked, real, leak, slip }) => (
        <tbody key={round}>
          <tr>
            <th scope="rowgroup" colSpan={3}>
              <div>
                {text.round(round)}
                {leak && <span>{mine ? words.notebook.theirLeak : words.notebook.ourLeak}</span>}
                {slip && <span>{mine ? words.notebook.ourSlip : words.notebook.theirSlip}</span>}
              </div>
            </th>
          </tr>
          {clues.map((clue, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: tropy mają stałe miejsca
            <tr key={i}>
              <td>{clue ?? <span className={ui.muted}>{text.online.noClue}</span>}</td>
              <td data-wrong={real !== null && picked[i] !== null && picked[i] !== real[i]}>
                {picked[i] ?? text.notebook.none}
              </td>
              <td>{real?.[i] ?? text.notebook.unknown}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

interface NotebookProps {
  view: View;
  timing: Timing;
  /** Strona, od której dziennik się otwiera. */
  start: Team;
  /** Pełny przycisk zamiast małego w górnym pasku. */
  big?: boolean;
}

/** Dziennik tropów obu redakcji. Można do niego zajrzeć w każdej chwili. */
export function Notebook({ view, timing, start, big }: NotebookProps) {
  // Strona wybrana na telefonie. `null`, gdy dziennik jest zamknięty.
  const [shown, setShown] = useState<Team | null>(null);
  const name = (team: Team) => (team === view.team ? text.notebook.ours : text.notebook.theirs);
  const short = (team: Team) =>
    team === view.team ? text.notebook.oursShort : text.notebook.theirsShort;
  const teams = [view.team, rivalOf(view.team)] as const;
  const open = { onClick: () => setShown(start), children: text.notebook.title };
  return (
    <>
      {big ? <Button ghost {...open} /> : <BarButton icon="book" {...open} />}
      {shown && (
        <Sheet
          title={text.notebook.title}
          wide
          aside={<Clock timing={timing} />}
          onClose={() => setShown(null)}
        >
          <div className={s.tabs}>
            <Choice options={teams} value={shown} label={name} show={short} onPick={setShown} />
          </div>
          <div className={s.pages}>
            {teams.map((team) => (
              <section
                key={team}
                data-team={team}
                data-shown={team === shown}
                aria-label={name(team)}
              >
                <h3>{name(team)}</h3>
                <Rounds entries={entriesOf(view, team)} mine={team === view.team} />
                <Archive team={team} view={view} />
              </section>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
