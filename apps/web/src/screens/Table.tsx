import { type Result, rivalsGuess, speakerOf, TEAMS, type View } from '@przeciek/engine';
import { type MouseEvent, useState } from 'react';
import type { Event } from '../game/session';
import { Clock } from '../room/Clock';
import { text } from '../text';
import { GameBar, RoundLabel } from '../ui/GameBar';
import { Icon } from '../ui/Icon';
import { useTeamNames } from '../ui/teamNames';
import { Button, Heading, ScoreCard, Screen, Sheet, ui } from '../ui/ui';
import { words } from '../wording';
import s from './Table.module.css';
import { TurnEnd } from './TurnEnd';

/** Układ może podejrzeć tylko redakcja, której tura trwa. */
const PEEKS = ['topics', 'code'] as const;

/**
 * Układy z poprzednich tur, zwinięte, żeby nie odciągały uwagi od rozmowy.
 * Rozwijają się pod przyciskiem, a gdy brakuje na to miejsca, otwierają się w oknie.
 */
export function History({ results }: { results: readonly Result[] }) {
  const names = useTeamNames();
  const [inWindow, setInWindow] = useState(false);
  const rounds = [...new Set(results.map((r) => r.round))];
  const code = (round: number, team: string) =>
    results.find((r) => r.round === round && r.team === team)?.code.join('-');
  const table = (
    <table className={s.codes} aria-label={text.history}>
      <thead>
        <tr>
          <th scope="col">Runda</th>
          {TEAMS.map((t) => (
            <th scope="col" key={t}>
              {names[t].name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rounds.map((round) => (
          <tr key={round}>
            <th scope="row">{round}</th>
            {TEAMS.map((t) => (
              <td key={t}>{code(round, t)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
  /** Otwiera listę na próbę, jeszcze przed narysowaniem strony, i sprawdza, czy nie trzeba przewijać. */
  const toggle = (e: MouseEvent<HTMLElement>) => {
    const list = e.currentTarget.parentElement as HTMLDetailsElement;
    if (list.open) return;
    list.open = true;
    const { scrollHeight, clientHeight } = document.documentElement;
    list.open = false;
    if (scrollHeight <= clientHeight) return;
    e.preventDefault();
    setInWindow(true);
  };
  return (
    <>
      <details className={s.history}>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: summary jest przyciskiem, także z klawiatury */}
        <summary onClick={toggle}>
          {text.history}
          <Icon name="down" />
        </summary>
        {table}
      </details>
      {inWindow && (
        <Sheet title={text.history} onClose={() => setInWindow(false)}>
          {table}
        </Sheet>
      )}
    </>
  );
}

interface TableProps {
  view: View;
  /** Czy przed odsłonięciem układu ktoś musi jeszcze wpisać typ. */
  waitsForGuess: boolean;
  send: (event: Event) => void;
  onQuit: () => void;
}

/** Ekran wspólny na czas rozmowy. Nie pokazuje żadnych sekretów. */
export function Table({ view, waitsForGuess, send, onQuit }: TableProps) {
  const names = useTeamNames();
  const speaker = speakerOf(view.players, view.active, view.round);
  const counted = view.rules.scoring === 'guesses';
  return (
    <Screen wide>
      <GameBar
        onSettings={() => send({ type: 'openSettings' })}
        onEnd={view.rules.scoring === 'none' ? () => send({ type: 'finish' }) : undefined}
        onLeave={onQuit}
      >
        <RoundLabel round={view.round} />
        <Clock timing={{ deadline: view.deadline, offset: 0 }} />
      </GameBar>
      <div className={`${ui.columns} ${ui.roomy}`}>
        <div className={ui.column}>
          <Heading title={text.tableTitle(names[view.active])}>
            {speaker && `${text.speaks(speaker)} `}
            {counted && !waitsForGuess
              ? text.tableReady
              : rivalsGuess(view)
                ? words.tableBoth(names[view.active])
                : words.tableAlone(names[view.active])}
          </Heading>
          <div className={ui.pair}>
            {TEAMS.map((team) => (
              <ScoreCard key={team} team={team} view={view}>
                <div className={s.peeks}>
                  {(team === view.active ? PEEKS : PEEKS.slice(0, 1)).map((what) => (
                    <button
                      type="button"
                      key={what}
                      className={s.peek}
                      onClick={() => send({ type: 'peek', what, team })}
                    >
                      {what === 'topics' ? text.peekTopics : text.peekCode}
                    </button>
                  ))}
                </div>
              </ScoreCard>
            ))}
          </div>
        </div>
        <div className={ui.column}>
          {view.results.length > 0 && <History results={view.results} />}
          <div className={ui.actions}>
            {counted ? (
              <Button onClick={() => send({ type: waitsForGuess ? 'openGuesses' : 'reveal' })}>
                {waitsForGuess ? text.openGuesses : text.reveal}
              </Button>
            ) : (
              <TurnEnd view={view} send={send} />
            )}
          </div>
        </div>
      </div>
    </Screen>
  );
}
