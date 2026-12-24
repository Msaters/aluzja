import { type Result, rivalsGuess, TEAMS, type View } from '@przeciek/engine';
import { useState } from 'react';
import type { Event } from '../game/session';
import { teamName, text } from '../text';
import { Button, Heading, LinkButton, ScoreCard, Screen, ui } from '../ui/ui';
import s from './Table.module.css';

/** Układ może podejrzeć tylko redakcja, której tura trwa. */
const PEEKS = ['topics', 'code'] as const;

function History({ results }: { results: readonly Result[] }) {
  const rounds = [...new Set(results.map((r) => r.round))];
  const code = (round: number, team: string) =>
    results.find((r) => r.round === round && r.team === team)?.code.join('-');
  return (
    <table className={s.history}>
      <caption>{text.history}</caption>
      <thead>
        <tr>
          <th scope="col">Runda</th>
          {TEAMS.map((t) => (
            <th scope="col" key={t}>
              {teamName[t]}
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
  const [quitting, setQuitting] = useState(false);
  const ready = view.rules.scoring === 'guesses' && !waitsForGuess;
  return (
    <Screen>
      <span>{text.round(view.round)}</span>
      <Heading title={text.tableTitle(view.active)}>
        {ready
          ? text.tableReady
          : rivalsGuess(view)
            ? text.tableBoth(view.active)
            : text.tableAlone(view.active)}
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
      {view.results.length > 0 && <History results={view.results} />}
      <div className={ui.actions}>
        {quitting ? (
          <section className={s.quit} aria-label={text.quit}>
            <p className={ui.muted}>{text.quitAsk}</p>
            <Button onClick={() => setQuitting(false)}>{text.quitNo}</Button>
            <Button ghost onClick={onQuit}>
              {text.quitYes}
            </Button>
          </section>
        ) : (
          <>
            <Button onClick={() => send({ type: waitsForGuess ? 'openGuesses' : 'reveal' })}>
              {waitsForGuess ? text.openGuesses : text.reveal}
            </Button>
            <LinkButton onClick={() => setQuitting(true)}>{text.quit}</LinkButton>
          </>
        )}
      </div>
    </Screen>
  );
}
